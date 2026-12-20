import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { isSupabaseConfigured } from "../env";
import type { SajuAnalysisResponse } from "./saju-api";
import type { ResultView } from "./result-view";
import { wealthIdentity, type WealthInput } from "./wealth-reading";

export const PREVIEW_COOKIE = "wealth_preview_owner";
export const previewEnabled = () => !isSupabaseConfigured();
const dir = path.join(process.cwd(), ".local-data", "saju-grade-wealth");
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export const wealthInputSchema = z.object({
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => {
    const date = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === v;
  }),
  birthTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/).nullable().optional(),
  timeUnknown: z.boolean().optional(), gender: z.enum(["male", "female"]), calendar: z.enum(["solar", "lunar"]),
});
export type ChartSnapshot = { input: WealthInput; analysis: SajuAnalysisResponse; view: ResultView };
export type PreviewOrder = ChartSnapshot & { id: string; owner: string; sku: string; amount: number; grade: boolean; wealth: boolean };
function chartFile(input: WealthInput) { return path.join(dir, `chart-${Buffer.from(wealthIdentity(input)).toString('hex')}.json`); }
export async function savePreviewChart(snapshot: ChartSnapshot) {
  if (!previewEnabled()) return;
  await mkdir(dir, { recursive: true });
  await writeFile(chartFile(snapshot.input), JSON.stringify(snapshot), { mode: 0o600 });
}
export async function readPreviewChart(input: WealthInput): Promise<ChartSnapshot | null> {
  if (!previewEnabled()) return null;
  try { return JSON.parse(await readFile(chartFile(input), "utf8")); } catch { return null; }
}
export async function createPreviewOrder(snapshot: ChartSnapshot, sku: string, amount: number, owner?: string): Promise<PreviewOrder> {
  if (!previewEnabled()) throw new Error("Preview disabled");
  const order = { ...snapshot, id: randomUUID(), owner: owner && uuid.test(owner) ? owner : randomUUID(), sku, amount,
    grade: sku !== "saju-grade-wealth", wealth: sku !== "saju-grade" };
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, `order-${order.id}.json`), JSON.stringify(order), { mode: 0o600, flag: 'wx' });
  return order;
}
export async function authorizedPreviewOrder(id: string, owner?: string, input?: WealthInput): Promise<PreviewOrder | null> {
  if (!previewEnabled() || !uuid.test(id) || !owner || !uuid.test(owner)) return null;
  try {
    const order: PreviewOrder = JSON.parse(await readFile(path.join(dir, `order-${id}.json`), "utf8"));
    return order.owner === owner && (!input || wealthIdentity(input) === wealthIdentity(order.input)) ? order : null;
  } catch { return null; }
}
export async function listPreviewOrders(owner?: string): Promise<PreviewOrder[]> {
  if (!previewEnabled() || !owner || !uuid.test(owner)) return [];
  const names = await readdir(dir).catch(() => [] as string[]);
  const orders = await Promise.all(names.filter(f => f.startsWith('order-')).map(f => authorizedPreviewOrder(f.slice(6, -5), owner)));
  return orders.filter((o): o is PreviewOrder => !!o).reverse();
}
