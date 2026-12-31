// 결과 메일 보내기 + 기록 + 못 보낸 것 다시 보내기(12/24 형님 ㄱㄱ).
// 예전엔 풀이를 다 만든 뒤 보내는 메일이 실패해도 아무 데도 안 남았다 — 손님이 못 받아도 우리가 몰랐다.
// 기록: analytics_events 의 result_mail(표를 새로 안 만든다). 주문 번호·성공 여부·실패 갈래만 적고 주소·이름은 안 적는다.
// 다시 보내기: 손님 방문(/api/track)과 하루 한 번 크론. 관리자 주문 화면에서 손으로도.
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resultMailTarget, sendResultEmail, type MailOutcome } from "@/lib/email";
import { countPendingChapters, hasRealInterpretation } from "@/lib/saju/chapters";
import { isMgPack, mgPickedSlugs } from "@/config/myeonggwa";
import { ADDON_LABEL, addonResultSlugs, canHaveAddon, orderResultSlugs } from "@/lib/saju/grade-wealth-addon";

export const MAIL_EVENT = "result_mail";
export const MAX_MAIL_TRIES = 8;
const WINDOW_MS = 3 * 86_400_000;
export type MailLog = { order: string; ok: boolean; code: string | null; at: string };
type From = "generate" | "email" | "retry" | "admin";

/** 다시 보내도 소용없는 실패 — 주소가 틀렸다. 사람이 봐야 한다 */
export const isBadAddress = (code: string | null) => /^(400|422)\b/.test(code ?? "");
/** 10분 → 20 → 40 … 최대 12시간 */
export const mailBackoffMs = (tries: number) => Math.min(10 * 60_000 * 2 ** Math.max(0, tries - 1), 12 * 3600_000);

/** also = 대표 말고 같이 산 풀이(W63 등급 묶음 주문의 재물운) — 메일에 단추가 하나 더 붙는다 */
type Mail = { order: string; to: string; member: boolean; resultId: string; productName: string; also?: { slug: string; resultId: string }[] };

export async function deliverResultMail(service: SupabaseClient, m: Mail & { from: From; round?: string }): Promise<MailOutcome> {
  // 같은 결과·같은 주소는 24시간에 한 통. round 가 바뀌면(실패 뒤 다시·관리자) 새로 보낸다.
  const who = createHash("sha256").update(m.to.trim().toLowerCase()).digest("hex").slice(0, 16);
  const also = (m.also ?? []).map((a) => ({ resultId: a.resultId, label: ADDON_LABEL[a.slug] ?? "같이 받은 풀이" }));
  const mail = await sendResultEmail({ to: m.to, member: m.member, resultId: m.resultId, productName: m.productName, key: `result/${m.resultId}/${who}${m.round ? `/${m.round}` : ""}`,
    ...(also.length ? { also } : {}) });
  if (mail.dup && (m.from === "generate" || m.from === "email")) return mail; // 겹쳐 불린 것 — 먼저 보낸 쪽이 적는다
  if (!mail.ok) console.error("[result-mail] 발송 실패", mail.code ?? "");
  // 메일은 이미 나갔다 — 기록이 안 돼도 손님 화면을 막지 않는다
  try {
    const { error } = await service.from("analytics_events")
      .insert({ event: MAIL_EVENT, path: "/mail", props: { order: m.order, ok: mail.ok, from: m.from, ...(mail.code ? { code: mail.code } : {}) } as never });
    if (error) console.error("[result-mail] 기록 실패", error.code);
  } catch (e) {
    console.error("[result-mail] 기록 실패", e instanceof Error ? e.message : "error");
  }
  return mail;
}

/** 지금 주문 상태로 보낼 메일을 만든다. 결제 전·다 환불·주소 없음·풀이 덜 됨이면 null */
export async function mailForOrder(service: SupabaseClient, orderUuid: string): Promise<Mail | null> {
  const { data: o, error } = await service.from("orders").select("id, status, user_id, guest_email, product_id, amount, refunded_amount").eq("id", orderUuid).maybeSingle();
  if (error) throw new Error(`orders: ${error.code}`);
  if (!o || o.status !== "paid" || ((o.refunded_amount ?? 0) > 0 && (o.refunded_amount ?? 0) >= o.amount)) return null;
  const [target, results, product] = await Promise.all([
    resultMailTarget(service, o),
    service.from("saju_results").select("id, interpretation_md, product_slug").eq("order_id", o.id).order("created_at", { ascending: true }).limit(20), // 명과학 정본은 열 권
    service.from("products").select("name, slug, bundle_slugs").eq("id", o.product_id).maybeSingle(),
  ]);
  const done = (results.data ?? []).filter((r) => hasRealInterpretation(r.interpretation_md) && !countPendingChapters(r.interpretation_md));
  if (!target || !done.length || done.length < (results.data ?? []).length) return null;
  const productName = product.data?.name ?? "사주";
  const links = await addonMailLinks(service, o.id, product.data as { slug?: string; bundle_slugs?: string[] | null } | null, done as { id: string; product_slug?: string | null }[]);
  if (links === "wait") return null; // 같이 산 재물운이 아직이면 안 보낸다(둘 다 된 뒤 한 통)
  if (links) return { order: o.id, ...target, ...links, productName };
  return { order: o.id, ...target, resultId: done[0].id as string, productName };
}

/**
 * W63 등급 묶음 주문(재물운 같이)이면 대표 = 등급 풀이, also = 재물운. 다 안 됐으면 "wait".
 * 명과학 묶음은 고른 권이 다 됐을 때 첫 권 하나(그 화면 책장에서 나머지로 간다), 덜 됐으면 "wait".
 * 묶음 주문이 아니면 null — 부르는 쪽이 예전 규칙(첫 완성 결과지 하나)을 그대로 쓴다.
 */
export async function addonMailLinks(
  service: SupabaseClient, orderUuid: string,
  product: { slug?: string; bundle_slugs?: string[] | null } | null,
  done: { id: string; product_slug?: string | null }[],
): Promise<{ resultId: string; also: { slug: string; resultId: string }[] } | "wait" | null> {
  if (!product?.slug) return null;
  const head = { slug: product.slug, bundle_slugs: product.bundle_slugs ?? null };
  if (isMgPack(product.slug)) {
    const { data: mgInput } = await service.from("saju_inputs").select("concerns").eq("order_id", orderUuid).maybeSingle();
    const picked = mgPickedSlugs(product.slug, (mgInput as { concerns?: string[] | null } | null)?.concerns ?? null);
    const rowOf = new Map(done.map((r) => [r.product_slug ?? "", r.id]));
    return picked?.every((s) => rowOf.has(s)) ? { resultId: rowOf.get(picked[0])!, also: [] } : "wait";
  }
  if (!canHaveAddon(head)) return null; // 등급 주문이 아니면 손님 입력을 읽지 않는다
  const { data: input } = await service.from("saju_inputs").select("concerns").eq("order_id", orderUuid).maybeSingle();
  const concerns = (input as { concerns?: string[] | null } | null)?.concerns ?? null;
  if (!addonResultSlugs(head, concerns).length) return null;
  const targets = orderResultSlugs(head, concerns);
  const bySlug = new Map(done.map((r) => [r.product_slug ?? "", r.id]));
  if (!targets.every((t) => bySlug.has(t))) return "wait";
  return { resultId: bySlug.get(targets[0])!, also: targets.slice(1).map((t) => ({ slug: t, resultId: bySlug.get(t)! })) };
}

/** 주문마다 메일 기록을 모은다. sentAt 이 있으면 간 것, 없으면 마지막 실패 */
export function mailStates(logs: MailLog[]): Map<string, { sentAt: string | null; fails: number; lastAt: string; code: string | null }> {
  const map = new Map<string, { sentAt: string | null; fails: number; lastAt: string; code: string | null }>();
  for (const l of [...logs].sort((a, b) => a.at.localeCompare(b.at))) {
    const s = map.get(l.order) ?? { sentAt: null, fails: 0, lastAt: l.at, code: null };
    map.set(l.order, { sentAt: l.ok ? l.at : s.sentAt, fails: s.fails + (l.ok ? 0 : 1), lastAt: l.at, code: l.ok ? s.code : l.code });
  }
  return map;
}

export function toMailLogs(rows: { props: unknown; created_at: string }[] | null): MailLog[] {
  return (rows ?? []).map((r) => {
    const p = (r.props ?? {}) as { order?: string; ok?: boolean; code?: string };
    return { order: String(p.order ?? ""), ok: p.ok === true, code: p.code ?? null, at: r.created_at };
  }).filter((l) => l.order);
}

const givenUp = (s: { fails: number; code: string | null }) => s.fails >= MAX_MAIL_TRIES || isBadAddress(s.code);

/** 최근 3일 결과 메일을 못 받은 주문 */
async function unsentMails(service: SupabaseClient, now: number) {
  const { data, error } = await service.from("analytics_events").select("props, created_at").eq("event", MAIL_EVENT)
    .gte("created_at", new Date(now - WINDOW_MS).toISOString()).order("created_at", { ascending: false }).limit(1000);
  if (error) throw new Error(`mail logs: ${error.code}`);
  return [...mailStates(toMailLogs(data))].filter(([, s]) => !s.sentAt);
}

/** 이탈 화면·매일 점검용 숫자. stuck = 자동으로는 더 안 보내니 사람이 챙겨야 한다 */
export async function countUnsentMails(service: SupabaseClient, now = Date.now()): Promise<{ count: number; stuck: number }> {
  const left = await unsentMails(service, now);
  return { count: left.length, stuck: left.filter(([, s]) => givenUp(s)).length };
}

/** 못 보낸 결과 메일 중 때가 된 것을 limit 건까지 다시 보낸다(최근 3일). */
export async function retryResultMails(service: SupabaseClient, opts: { limit: number; now?: number }): Promise<{ failed: number; tried: number; sent: number }> {
  const now = opts.now ?? Date.now();
  const failed = await unsentMails(service, now);
  const due = failed.filter(([, s]) => !givenUp(s) && now - Date.parse(s.lastAt) >= mailBackoffMs(s.fails));
  let tried = 0, sent = 0;
  for (const [order, s] of due) {
    if (tried >= opts.limit) break;
    const mail = await mailForOrder(service, order);
    if (!mail) continue;
    tried++;
    // 답을 못 들은 실패(network)는 실제로 갔을 수 있다 → 처음 열쇠를 그대로 써서 두 통이 안 가게 한다
    const r = await deliverResultMail(service, { ...mail, from: "retry", round: s.code === "network" ? undefined : `r${s.fails}` });
    if (r.ok) sent++;
  }
  return { failed: failed.length, tried, sent };
}
