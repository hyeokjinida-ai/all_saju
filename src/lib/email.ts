// =====================================================
// 결과지 완성 이메일 발송 — Resend REST API (의존성 없이 fetch).
// =====================================================
// RESEND_API_KEY 가 있어야 동작(없으면 조용히 스킵 — 결과 생성은 막지 않음).
// 필요 env: RESEND_API_KEY, EMAIL_FROM(도메인 인증된 발신자), NEXT_PUBLIC_SITE_URL(링크 절대경로).
// 발신 도메인 미인증 시 Resend 테스트 발신자(onboarding@resend.dev)로 폴백 — 본인에게만 전송됨.

import type { SupabaseClient } from "@supabase/supabase-js";
import { realEmail } from "@/lib/no-email";

export function isEmailConfigured() {
  return !!process.env.RESEND_API_KEY;
}

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || "").replace(/\/$/, "");
}

// 이메일 머리 브랜드 — 락업 이미지, 절대 URL 이 필요하다.
// ⚠ 운영 SITE_URL 이 비었거나 localhost 면 메일함에서 그림이 깨진다(런칭 블로커 항목).
//    그 경우엔 글자로 떨어뜨린다 — 깨진 이미지 아이콘보다 낫다.
// ⚠ Gmail 은 이미지를 프록시로 캐시한다. 자산을 다시 구워도 파일명을 바꾸지 말 것(캐시가 갈린다).
function brandMark(): string {
  const base = siteUrl();
  if (!base || base.includes("localhost")) {
    return `<div style="font-family:serif;font-weight:800;font-size:20px;letter-spacing:.08em;color:#f3edff;">명운록</div>`;
  }
  return `<img src="${base}/brand/logo-h-ivory.png" alt="명운록" width="120" height="44" style="display:block;margin:0 auto;width:120px;height:auto;border:0;" />`;
}

/**
 * 결과 링크를 받을 주소 — 결제할 때 적은 이메일이 먼저, 없으면 회원 계정(카카오·이메일) 주소.
 * 회원 결과지는 주문한 계정으로 로그인해야 열리므로 member 를 같이 돌려준다(메일 안내 줄).
 * 계정 조회가 실패해도 결과 생성은 막지 않는다 — null 이면 안 보낸다.
 */
export async function resultMailTarget(
  service: SupabaseClient,
  order: { user_id?: string | null; guest_email?: string | null },
): Promise<{ to: string; member: boolean } | null> {
  const member = !!order.user_id;
  const typed = realEmail(order.guest_email);
  if (typed) return { to: typed, member };
  if (!order.user_id) return null;
  try {
    const { data } = await service.auth.admin.getUserById(order.user_id);
    const account = data.user?.email?.trim();
    return account ? { to: account, member } : null;
  } catch {
    return null;
  }
}

/** W63 — 대표 결과지 말고 같이 산 풀이(등급 묶음 주문의 재물운) 단추 */
export type MailAlsoLink = { url: string; label: string };

function resultEmailHtml(url: string, productName: string, member: boolean, also: MailAlsoLink[] = []) {
  return `<!DOCTYPE html><html lang="ko"><body style="margin:0;background:#0f0a1c;padding:32px 16px;font-family:'Apple SD Gothic Neo',Pretendard,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#160e30;border:1px solid rgba(180,140,255,.25);border-radius:18px;overflow:hidden;">
      <tr><td style="padding:28px 28px 0;text-align:center;">
        ${brandMark()}
      </td></tr>
      <tr><td style="padding:22px 28px 6px;text-align:center;">
        <div style="font-family:serif;font-weight:800;font-size:22px;color:#ffffff;line-height:1.4;">결과지가 도착했어요</div>
        <p style="margin:12px 0 0;font-size:14px;line-height:1.7;color:#cbb8f0;">${productName} 풀이가 완성됐어요.<br/>아래 버튼으로 평생 다시 볼 수 있어요.${also.length ? `<br/>같이 받은 ${also.map((a) => a.label).join("·")}도 아래 단추로 열려요.` : ""}${member ? "<br/>결제할 때 쓴 계정으로 로그인하면 열려요." : ""}</p>
      </td></tr>
      <tr><td style="padding:24px 28px 6px;text-align:center;">
        <a href="${url}" style="display:inline-block;padding:15px 30px;border-radius:14px;background:#ffffff;color:#3a1a8a;font-weight:800;font-size:15px;text-decoration:none;">결과지 확인하기 →</a>
      </td></tr>${also.map((a) => `
      <tr><td style="padding:12px 28px 0;text-align:center;">
        <a href="${a.url}" data-mail-also style="display:inline-block;padding:13px 26px;border-radius:14px;border:1px solid rgba(255,255,255,.55);color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;">${a.label} 보기 →</a>
      </td></tr>`).join("")}
      <tr><td style="padding:18px 28px 28px;text-align:center;">
        <p style="margin:0;font-size:11px;color:#9a8cd0;line-height:1.6;">버튼이 안 열리면 아래 주소를 복사해 주세요<br/><span style="color:#b8a4e0;word-break:break-all;">${url}</span></p>
      </td></tr>
    </table>
    <p style="margin:18px 0 0;font-size:11px;color:#6b5e96;">명운록</p>
  </td></tr></table>
  </body></html>`;
}

/** code: 실패 갈래(관리자 화면·다시 보내기용, 주소는 안 담는다) · dup: 같은 메일이 이미 나갔거나 나가는 중 */
export type MailOutcome = { ok: boolean; skipped?: boolean; dup?: boolean; code?: string; error?: string };
const RETRY_WAITS = [1000, 3000]; // 잠깐 막힌 것(서버 오류·몰림·끊김)은 그 자리에서 두 번 더

// 결과지 링크를 이메일로 발송. 베스트 에포트(실패해도 throw 안 함).
// key: Resend 가 24시간 동안 같은 key 를 한 번만 보낸다 — 풀이가 끝난 순간과 손님이 이메일을 적은 순간이 겹치면 두 통 나갔다(12/24).
export async function sendResultEmail(opts: { to: string; resultId: string; productName: string; member?: boolean; key?: string;
  /** W63 같이 산 풀이(등급 묶음 주문의 재물운) — 대표 단추 아래 단추 하나씩 */
  also?: { resultId: string; label: string }[] }): Promise<MailOutcome> {
  if (!isEmailConfigured()) return { ok: false, skipped: true, code: "off" };
  const base = siteUrl();
  // 운영에서 NEXT_PUBLIC_SITE_URL 이 비었거나 localhost 면 링크가 죽은 메일이 나간다.
  // 그런 메일은 "결과지 왔다"고 해놓고 안 열리는 것이라 아무것도 안 보내느니만 못하다 —
  // 보내지 말고 크게 남긴다(결과지 자체는 이미 저장돼 있고, 크론이 다시 시도한다).
  if (!base || /localhost|127\.0\.0\.1/.test(base)) {
    const msg = `NEXT_PUBLIC_SITE_URL 이 '${base || "(비어 있음)"}' — 링크가 죽은 메일이라 발송을 막았다`;
    console.error("[email] " + msg);
    return { ok: false, code: "site_url", error: msg };
  }
  const url = `${base}/results/${opts.resultId}`;
  const from = process.env.EMAIL_FROM || "명운록 <onboarding@resend.dev>";
  const body = JSON.stringify({
    from,
    to: opts.to,
    subject: `[명운록] ${opts.productName} 결과지가 도착했어요`,
    html: resultEmailHtml(url, opts.productName, !!opts.member, (opts.also ?? []).map((a) => ({ url: `${base}/results/${a.resultId}`, label: a.label }))),
  });
  for (let i = 0; ; i++) {
    const r = await postMail(body, opts.key);
    if (r.ok || !r.again || i >= RETRY_WAITS.length) return { ok: r.ok, dup: r.dup, code: r.code, error: r.error };
    await new Promise((done) => setTimeout(done, RETRY_WAITS[i]));
  }
}

async function postMail(body: string, key?: string): Promise<MailOutcome & { again?: boolean }> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", ...(key ? { "Idempotency-Key": key } : {}) },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { ok: true };
    const t = await res.text().catch(() => "");
    const name = /"name"\s*:\s*"([a-z_]{1,40})"/.exec(t)?.[1] ?? "";
    // 같은 key 로 이미 보냈거나 지금 보내는 중 — 손님은 그 한 통을 받는다
    if (res.status === 409 && key) return { ok: true, dup: true };
    const again = res.status >= 500 || (res.status === 429 && !name.includes("quota"));
    return { ok: false, again, code: `${res.status}${name ? ` ${name}` : ""}`, error: `resend ${res.status} ${t.slice(0, 200)}` };
  } catch (e) {
    return { ok: false, again: true, code: "network", error: e instanceof Error ? e.message : String(e) };
  }
}
