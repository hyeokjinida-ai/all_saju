import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import { SAJU_GRADE_PRICE } from "../../config/saju-grade-checkout";
import type { GradeResultInput } from "./schema";
export const REMOTE = !!process.env.VERCEL || process.env.SAJU_GRADE_REMOTE === "1";

export type GradeOrder = {
  id: string; amount: number; depositor: string; createdAt: string;
  method: "manual" | "toss";
  status: "awaiting" | "awaiting_deposit" | "deposit_reported" | "paid";
  reportedAt?: string; confirmedAt?: string; confirmationReference?: string;
};
export type GradeRecord = { input?: GradeResultInput; createdAt: string; order?: GradeOrder };
// TODO(운영): 전용 DB·인증·보존/삭제 정책으로 교체. 기존 운영 Supabase는 사용하지 않는다.
const root = path.join(process.cwd(), ".local-data", "saju-grade");
const validId = /^[0-9a-f-]{36}$/i;
export function assertLocalStore() {
  if (REMOTE) throw new Error("로컬 주문 저장소는 배포 환경에서 사용할 수 없습니다.");
}
function filename(id: string) {
  if (!validId.test(id)) throw new Error("잘못된 결과 ID입니다.");
  return path.join(root, `${id}.json`);
}
export async function readGradeRecord(id: string): Promise<GradeRecord | null> {
  assertLocalStore();
  try { return JSON.parse(await readFile(filename(id), "utf8")) as GradeRecord; }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
}
async function locked<T>(action: () => Promise<T>) {
  assertLocalStore();
  await mkdir(root, { recursive: true });
  const lock = path.join(root, ".lock");
  let acquired = false;
  for (let n = 0; n < 100; n++) {
    try { await mkdir(lock); acquired = true; break; }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
  if (!acquired) throw new Error("주문 처리 중입니다. 잠시 후 다시 시도해 주세요.");
  try { return await action(); } finally { await rm(lock, { recursive: true }); }
}
async function save(id: string, record: GradeRecord) {
  const target = filename(id);
  const temporary = `${target}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(record, null, 2), { mode: 0o600 });
  await rename(temporary, target);
}
export async function createGradeResult(input: GradeResultInput) {
  if (REMOTE) return input.sessionId;
  return locked(async () => {
    const existing = await readGradeRecord(input.sessionId);
    if (!existing) await save(input.sessionId, { input, createdAt: new Date().toISOString() });
    // 선결제(바로 결제)로 먼저 만든 주문 기록에 생년월일 결과를 나중에 붙인다.
    else if (!existing.input) { existing.input = input; await save(input.sessionId, existing); }
    return input.sessionId;
  });
}
export async function saveGradeInput(id: string, input: GradeResultInput) {
  return locked(async () => {
    const record = await readGradeRecord(id);
    if (!record) throw new Error("주문을 찾을 수 없습니다.");
    if (!record.input) { record.input = input; await save(id, record); }
    return record;
  });
}
export async function createGradeOrder(id: string, depositor: string, method: GradeOrder["method"] = "manual", amount: number = SAJU_GRADE_PRICE) {
  return locked(async () => {
    const record = await readGradeRecord(id);
    if (!record) throw new Error("무료 결과를 찾을 수 없습니다.");
    if (!record.order) {
      record.order = { id: `SG-${randomUUID()}`, amount, depositor, method,
        createdAt: new Date().toISOString(), status: method === "toss" ? "awaiting" : "awaiting_deposit" };
      await save(id, record);
    }
    return record.order;
  });
}
/** 선결제(바로 결제) 세션: 무료 결과 입력 없이 주문만 먼저 만든다. 생년월일은 결제 후에 붙는다. */
export async function createDirectGradeOrder(id: string, depositor: string, method: GradeOrder["method"] = "manual", amount: number = SAJU_GRADE_PRICE) {
  return locked(async () => {
    const record = await readGradeRecord(id);
    if (record?.order) return record.order;
    const next: GradeRecord = {
      createdAt: new Date().toISOString(),
      order: { id: `SG-${randomUUID()}`, amount, depositor, method,
        createdAt: new Date().toISOString(), status: method === "toss" ? "awaiting" : "awaiting_deposit" },
    };
    await save(id, next);
    return next.order!;
  });
}
export async function reportGradeDeposit(id: string) {
  return locked(async () => {
    const record = await readGradeRecord(id);
    if (!record?.order) throw new Error("주문을 찾을 수 없습니다.");
    if (record.order.method !== "manual") throw new Error("무통장 입금 주문이 아닙니다.");
    if (record.order.status === "awaiting_deposit") {
      record.order.status = "deposit_reported";
      record.order.reportedAt = new Date().toISOString();
      await save(id, record);
    }
    return record.order;
  });
}
// HTTP 엔드포인트 없음. OS 접근 권한이 있는 관리자의 CLI에서만 호출한다.
export async function confirmGradeDeposit(id: string, amount: number, reference: string) {
  return locked(async () => {
    const record = await readGradeRecord(id);
    if (!record?.order) throw new Error("주문을 찾을 수 없습니다.");
    if (record.order.method !== "manual") throw new Error("무통장 입금 주문이 아닙니다.");
    if (amount !== record.order.amount) throw new Error("실제 입금액이 주문 금액과 다릅니다.");
    if (!reference.trim()) throw new Error("은행 거래 확인 기록이 필요합니다.");
    if (record.order.status !== "paid") {
      record.order.status = "paid";
      record.order.confirmedAt = new Date().toISOString();
      record.order.confirmationReference = reference.trim();
      await save(id, record);
    }
    return record.order;
  });
}
export async function confirmGradeCard(id: string, orderId: string, amount: number, paymentKey: string) {
  return locked(async () => {
    const record = await readGradeRecord(id);
    if (!record?.order || record.order.id !== orderId || record.order.amount !== amount || record.order.method !== "toss") {
      throw new Error("주문 정보가 일치하지 않습니다.");
    }
    if (record.order.status !== "paid") {
      record.order.status = "paid";
      record.order.confirmedAt = new Date().toISOString();
      record.order.confirmationReference = paymentKey;
      await save(id, record);
    }
    return record.order;
  });
}
export async function listGradeOrders() {
  const { readdir } = await import("node:fs/promises");
  assertLocalStore();
  await mkdir(root, { recursive: true });
  const files = (await readdir(root)).filter(f => f.endsWith(".json"));
  const records = await Promise.all(files.map(f => readGradeRecord(f.slice(0, -5))));
  return records.filter((r): r is GradeRecord & { order: GradeOrder } => !!r?.order)
    .map(r => ({ resultId: r.input?.sessionId ?? "", ...r.order }));
}
