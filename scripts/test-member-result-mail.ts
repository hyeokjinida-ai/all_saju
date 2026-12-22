// 결과 링크 메일이 비회원·회원 모두에게 가는지 — 실제 발송·DB 없이(fetch 가짜, service 가짜).
import assert from "node:assert/strict";
import { resultMailTarget, sendResultEmail } from "../src/lib/email";

const service = (email: string | null, boom = false) => ({
  auth: { admin: { getUserById: async () => { if (boom) throw new Error("down"); return { data: { user: email ? { email } : null } }; } } },
}) as never;

async function main() {
  assert.deepEqual(await resultMailTarget(service("acc@example.invalid"), { user_id: null, guest_email: "g@example.invalid" }), { to: "g@example.invalid", member: false });
  assert.deepEqual(await resultMailTarget(service("acc@example.invalid"), { user_id: "u", guest_email: null }), { to: "acc@example.invalid", member: true });
  assert.deepEqual(await resultMailTarget(service("acc@example.invalid"), { user_id: "u", guest_email: "typed@example.invalid" }), { to: "typed@example.invalid", member: true });
  assert.equal(await resultMailTarget(service(null), { user_id: "u", guest_email: null }), null);
  assert.equal(await resultMailTarget(service(null, true), { user_id: "u", guest_email: null }), null);
  assert.equal(await resultMailTarget(service(null), { user_id: null, guest_email: null }), null);

  process.env.RESEND_API_KEY = "test"; process.env.EMAIL_FROM = "명운록 <a@example.invalid>"; process.env.NEXT_PUBLIC_SITE_URL = "https://example.invalid";
  const sent: { to: string; html: string }[] = [];
  globalThis.fetch = (async (_url: unknown, init: { body: string }) => { sent.push(JSON.parse(init.body)); return new Response("{}"); }) as never;
  await sendResultEmail({ to: "g@example.invalid", member: false, resultId: "r1", productName: "귀신사주" });
  await sendResultEmail({ to: "m@example.invalid", member: true, resultId: "r2", productName: "귀신사주" });
  assert.ok(!sent[0].html.includes("로그인하면"), "비회원 메일엔 로그인 안내가 없다");
  assert.ok(sent[1].html.includes("결제할 때 쓴 계정으로 로그인하면 열려요"), "회원 메일엔 로그인 안내가 있다");
  assert.ok(sent[1].html.includes("https://example.invalid/results/r2"));
  console.log("PASS member-result-mail");
}
void main();
