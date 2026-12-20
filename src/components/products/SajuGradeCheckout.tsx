"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { TossPaymentsWidgets } from "@tosspayments/tosspayments-sdk";
import type { GradeResultInput } from "@/lib/saju-grade/schema";
import { businessInfo } from "@/config/site";
import { SAJU_GRADE_PRICE, GRADE_CHAPTERS } from "@/config/saju-grade-checkout";
import type { GradeOrder } from "@/lib/saju-grade/store";
import styles from "./SajuGradeCheckout.module.css";

type Snapshot = {
  person: string; typeName: string; mode: "manual" | "live"; liveReady: boolean;
  tossUi: "direct" | "widget" | null;
  order: Pick<GradeOrder, "id" | "amount" | "depositor" | "status" | "createdAt" | "method" | "confirmedAt"> | null;
  bank: { bank: string; account: string; holder: string; ready: boolean };
  chapters: { title: string; paragraphs: string[] }[] | null;
};
const won = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;
export function SajuGradeCheckout({ remote = false }: { remote?: boolean }) {
  const widgets = useRef<TossPaymentsWidgets | null>(null);
  const [widgetReady, setWidgetReady] = useState(false);
  function savedInput(resultId: string): GradeResultInput | undefined {
    if (!remote) return;
    let record;
    try { record = JSON.parse(localStorage.getItem(`saju-grade-result:${resultId}`) || "null"); } catch {}
    if (!record?.grade) throw new Error("이 브라우저에 저장된 무료 결과가 없어요. 먼저 무료 결과를 확인해 주세요.");
    return { sessionId: resultId, name: record.name, birthDate: record.birthDate, birthTime: record.birthTime,
      timeUnknown: record.timeUnknown, gender: record.gender, calendar: record.calendar,
      grade: { ...record.grade, daeunYears: record.grade.daeunYears ?? [] } };
  }
  const [id, setId] = useState("");
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [depositor, setDepositor] = useState("");
  const [consent, setConsent] = useState(false);
  async function payCard(resultId: string, order: NonNullable<Snapshot["order"]>) {
    try { localStorage.setItem("saju-grade-latest", resultId); } catch {
      throw new Error("카드결제 후 주문을 복구하려면 브라우저 저장소를 허용해 주세요.");
    }
    const urls = { orderId: order.id, orderName: "명운록 사주 등급 전체 풀이",
      successUrl: `${window.location.origin}/products/saju-grade/unlock?tossReturn=1`,
      failUrl: `${window.location.origin}/products/saju-grade/unlock?tossFailed=1` };
    if (snapshot?.tossUi === "widget") {
      if (!widgets.current || !widgetReady) throw new Error("결제수단을 준비하고 있어요. 잠시 후 다시 시도해 주세요.");
      await widgets.current.requestPayment(urls);
      return;
    }
    if (snapshot?.tossUi !== "direct") throw new Error("카드결제 준비 중입니다.");
    const { loadPayment } = await import("@/lib/toss/client");
    const payment = await loadPayment(resultId);
    await payment.requestPayment({ method: "CARD", amount: { currency: "KRW", value: order.amount },
      ...urls,
    });
  }
  async function refresh(resultId: string) {
    let receipt = {};
    try { receipt = JSON.parse(localStorage.getItem(`saju-grade-payment:${resultId}`) || "{}"); } catch {}
    const response = await fetch("/api/saju-grade", { cache: "no-store",
      headers: { Authorization: `Bearer ${resultId}`, ...(remote ? { "Content-Type": "application/json" } : {}) },
      ...(remote ? { method: "POST", body: JSON.stringify({ ...receipt, action: "status", input: savedInput(resultId) }) } : {}) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    setSnapshot(data);
    setDepositor(previous => previous || data.person);
    setError("");
  }
  useEffect(() => {
    let resultId = window.location.hash.slice(1);
    try { resultId ||= localStorage.getItem("saju-grade-latest") ?? ""; } catch {}
    if (!/^[0-9a-f-]{36}$/i.test(resultId)) {
      setError("저장된 무료 결과가 없어요. 먼저 사주 등급을 확인해 주세요."); return;
    }
    setId(resultId);
    const query = new URLSearchParams(window.location.search);
    let input: GradeResultInput | undefined;
    try { input = savedInput(resultId); } catch (err) { setError((err as Error).message); return; }
    if (query.get("tossReturn") === "1") {
      setBusy(true);
      void fetch("/api/saju-grade", { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${resultId}` },
        body: JSON.stringify({ action: "confirm-card", paymentKey: query.get("paymentKey"),
          orderId: query.get("orderId"), amount: Number(query.get("amount")), input }),
      }).then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        localStorage.setItem(`saju-grade-payment:${resultId}`, JSON.stringify({ paymentKey: query.get("paymentKey"), orderId: query.get("orderId") }));
        await refresh(resultId);
        window.history.replaceState(null, "", `${window.location.pathname}#${resultId}`);
      }).catch(err => setError(`${err.message} 승인 확인이 끝나지 않았습니다. 결제창을 다시 열지 말고 이 주소를 보관한 뒤 새로고침하거나 고객센터로 문의해 주세요.`))
        .finally(() => setBusy(false));
    } else {
      window.history.replaceState(null, "", `${window.location.pathname}#${resultId}`);
      void refresh(resultId).then(() => {
        if (query.get("tossFailed")) setError("카드결제가 취소되었거나 승인되지 않았어요. 다시 시도할 수 있습니다.");
      }).catch(err => setError(err.message));
    }
  }, []);
  useEffect(() => {
    if (!id || snapshot?.mode !== "live" || !snapshot.liveReady || snapshot.tossUi !== "widget" || snapshot.order?.status === "paid") return;
    let cancelled = false;
    const rendered: { destroy: () => Promise<void> }[] = [];
    setWidgetReady(false);
    void (async () => {
      const { loadWidgets } = await import("@/lib/toss/client");
      const instance = await loadWidgets(id);
      if (cancelled) return;
      await instance.setAmount({ currency: "KRW", value: SAJU_GRADE_PRICE });
      let methods;
      try { methods = await instance.renderPaymentMethods({ selector: "#saju-grade-payment-methods", variantKey: "new" }); }
      catch { if (cancelled) return; methods = await instance.renderPaymentMethods({ selector: "#saju-grade-payment-methods", variantKey: "DEFAULT" }); }
      rendered.push(methods);
      if (cancelled) { await methods.destroy(); return; }
      const agreement = await instance.renderAgreement({ selector: "#saju-grade-agreement", variantKey: "AGREEMENT" });
      rendered.push(agreement);
      if (cancelled) { await agreement.destroy(); return; }
      widgets.current = instance; setWidgetReady(true);
    })().catch(() => { if (!cancelled) setError("결제수단을 불러오지 못했어요. 새로고침 후 다시 확인해 주세요."); });
    return () => { cancelled = true; widgets.current = null; setWidgetReady(false); for (const view of rendered) void view.destroy().catch(() => {}); };
  }, [id, snapshot?.mode, snapshot?.liveReady, snapshot?.tossUi, snapshot?.order?.status === "paid"]);
  useEffect(() => {
    if (remote || !id || !snapshot?.order || snapshot.order.status === "paid") return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh(id).catch(err => setError(err.message));
    }, 10000);
    return () => clearInterval(timer);
  }, [id, snapshot?.order?.status]);
  async function act(action: "order" | "deposit") {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/saju-grade", { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${id}` },
        body: JSON.stringify({ action, depositor: depositor.trim(), consent, input: savedInput(id) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      try { localStorage.setItem(`saju-grade-order:${id}`, JSON.stringify(data.order)); } catch {}
      if (action === "order" && data.order.method === "toss" && data.order.status !== "paid") {
        setSnapshot(previous => previous ? { ...previous, order: data.order } : previous);
        await payCard(id, data.order);
        return;
      }
      await refresh(id);
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (err) { setError(err instanceof Error ? err.message : "주문 처리에 실패했어요. 다시 시도해 주세요."); }
    finally { setBusy(false); }
  }
  const order = snapshot?.order;
  const paid = order?.status === "paid";
  const reported = order?.status === "deposit_reported";
  const live = snapshot?.mode === "live";
  const ready = live ? snapshot.liveReady && snapshot.tossUi !== null && (snapshot.tossUi !== "widget" || widgetReady) : snapshot?.bank.ready;
  return <div className={styles.page}>
    <nav className={styles.nav}><Link href={`/products/saju-grade/result${id ? `#${id}` : ""}`}>‹ 무료 결과</Link><span>명운록 · 정통 사주</span></nav>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {!snapshot ? <div className={styles.card}>
      <h1 className={styles.title}>{error ? "결과를 확인해 주세요" : "결과를 불러오고 있어요"}</h1>
      <Link href="/products/saju-grade" className={`${styles.button} mt-6`}>무료 등급 확인하기</Link>
    </div> : <>
      <p className={styles.kicker}>命運錄 · {snapshot.typeName}</p>
      {paid ? <>
        <span className={styles.status}>{order.method === "toss" ? "카드결제 승인 완료" : "입금 확인 완료"} · 전체 풀이 해금</span>
        <h1 className={`font-myeongjo ${styles.title}`}>{snapshot.person}님의<br />다섯 장을 엽니다</h1>
        <p className={styles.lead}>주문번호 {order.id}<br />확인 금액 {won(order.amount)} · {order.method === "toss" ? "카드결제" : "무통장 입금"}</p>
        {order.confirmedAt && <p className={styles.lead}>승인 상태: 완료 · 승인 시각 {new Date(order.confirmedAt).toLocaleString("ko-KR")}</p>}
        <p className={styles.notice}>원국 지표에 바탕을 둔 규칙 기반 풀이입니다. 미래의 수익·만남·사건을 보장하지 않습니다.</p>
        {snapshot.chapters?.map((chapter, index) => <section className={`${styles.card} ${styles.paper}`} key={chapter.title}>
          <p>第 {index + 1} 章</p><h2 className="font-myeongjo">{chapter.title}</h2>
          {chapter.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        </section>)}
      </> : order?.method === "toss" ? <>
        <span className={styles.status}>주문번호 발급 · 카드 승인 전</span>
        <h1 className={`font-myeongjo ${styles.title}`}>카드결제를<br />진행해 주세요</h1>
        <p className={styles.lead}>주문번호 {order.id}<br />{won(order.amount)} · 결제 승인 확인 전까지 전체 풀이 잠금</p>
      </> : order ? <>
        <span className={styles.status}>{reported ? "주문 접수 완료 · 입금 확인 대기" : "주문번호 발급 · 입금 전"}</span>
        <h1 className={`font-myeongjo ${styles.title}`}>{reported ? <>입금 확인을<br />기다리고 있어요</> : <>아래 계좌로<br />입금해 주세요</>}</h1>
        <p className={styles.lead}>{reported ? "입금했다고 알려주신 주문을 접수했어요. 실제 입금 확인 전까지 유료 다섯 장은 잠겨 있습니다." : "아직 결제가 완료되지 않았어요. 아래 금액과 입금자명을 확인한 후 송금해 주세요."}</p>
        <section className={styles.card}><h2>무통장 입금 안내</h2>
          <dl className={styles.detail}>
            <div><dt>주문번호</dt><dd data-order-id>{order.id}</dd></div>
            <div><dt>입금 금액</dt><dd>{won(order.amount)}</dd></div>
            <div><dt>은행 / 계좌번호</dt><dd>{snapshot.bank.ready ? `${snapshot.bank.bank} ${snapshot.bank.account}` : "계좌 준비 중 · 아직 송금하지 마세요"}</dd></div>
            <div><dt>예금주</dt><dd>{snapshot.bank.holder || "확인 중"}</dd></div>
            <div><dt>입금자명</dt><dd>{order.depositor}</dd></div>
          </dl>
          <p>입금자명이 다르거나 금액을 잘못 보내셨다면 주문번호와 함께 고객센터로 문의해 주세요.</p>
        </section>
        <div className={styles.notice}>이 화면은 카드결제 승인 화면이 아닙니다. 주문 접수나 ‘입금했어요’ 버튼만으로 결제 완료·해금 처리되지 않습니다.</div>
        <section className={styles.card}><h2>입금 후에는 이렇게 진행돼요</h2>
          <ol><li>주문 금액과 입금자명으로 송금</li><li>‘입금했어요’로 확인 요청</li><li>관리자의 실제 입금 확인 후 이 페이지에서 해금</li></ol>
          <p>확인 전까지 잠금 유지 · 10초마다 상태 확인<br />아래 버튼으로 언제든 다시 확인할 수 있어요.</p>
          <button className={`${styles.button} ${styles.secondary}`} disabled={busy} onClick={() => {
            setBusy(true); void refresh(id).catch(err => setError(err.message)).finally(() => setBusy(false));
          }}>입금 확인 상태 새로고침</button>
          <button className={`${styles.button} ${styles.secondary}`} onClick={() => {
            void navigator.clipboard?.writeText(window.location.href).then(() => setError("주문 확인 주소를 복사했어요. 주소를 가진 분은 이 결과에 접근할 수 있으니 안전하게 보관해 주세요.")).catch(() => setError("주소창의 링크를 직접 저장해 주세요."));
          }}>주문 확인 주소 복사</button>
        </section>
      </> : <>
        <h1 className={`font-myeongjo ${styles.title}`}>{snapshot.person}님의 사주,<br />그다음 다섯 장</h1>
        <p className={styles.lead}>무료로 확인한 유형에서 한 걸음 더.<br />돈·일·관계의 선택을 구체적인 실천으로 이어갑니다. 생년월일을 다시 입력하지 않아도 됩니다.</p>
        <section className={styles.card}><h2 className="font-myeongjo">입금 확인 후 풀리는 것</h2>
          <ol className={styles.chapters}>{GRADE_CHAPTERS.map(([title, description], index) => <li key={title}><strong>0{index + 1} · {title}</strong><span>{description}</span></li>)}</ol>
          <p>원국 지표를 해석한 규칙 기반 리포트입니다. 특정 연도의 수익이나 미래 사건을 예측·보장하지 않습니다.</p>
        </section>
        <section className={styles.card}><h2>잠금 전과 후</h2>
          <table className={styles.compare}><thead><tr><th>내용</th><th>무료 결과</th><th>입금 확인 후</th></tr></thead><tbody>
            <tr><td>유형·원국·잠재력</td><td>공개</td><td>그대로 보관</td></tr>
            <tr><td>다섯 장의 풀이</td><td>잠금</td><td>전체 열람</td></tr>
            <tr><td>상황별 실천 방법</td><td>미리보기</td><td>장별 안내</td></tr>
          </tbody></table>
        </section>
        <section className={`${styles.card} ${styles.paper}`}><h2>구매 후기</h2><p>첫 구매 후기를 기다리고 있어요. 검증된 후기가 등록되면 이곳에서 확인할 수 있습니다.</p></section>
        <section className={styles.card}><h2>가격과 제공 방식</h2><div className={styles.price}>{won(SAJU_GRADE_PRICE)}</div><p>부가세 포함 · 1회 구매 · 정기 결제 없음<br />{live ? "카드 승인" : "무통장 입금 확인"} 후 현재 결과의 다섯 장을 열람합니다.</p>
          <label className={styles.label} htmlFor="grade-depositor">{live ? "주문자명" : "입금자명"}<input className={styles.input} id="grade-depositor" autoComplete="name" maxLength={60} value={depositor} onChange={e => setDepositor(e.target.value)} /></label>
          <label className={styles.consent}><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /><span>상품 내용, {live ? "카드결제" : "무통장 입금"} 방식, <Link href="/legal/refund-policy" className="underline" target="_blank">환불정책</Link>을 확인했으며, 결제 확인 후 콘텐츠 제공에 동의합니다.</span></label>
          {!ready && <p className={styles.notice}>{live ? "카드결제를 준비하고 있습니다. 아직 결제를 받을 수 없어요." : "입금 계좌를 준비하고 있습니다. 지금은 주문을 접수하거나 입금을 받을 수 없어요."} 고객센터로 문의해 주세요.</p>}
        </section>
        <section className={styles.card}><h2>환불과 문의</h2><p>구매·이용 가능일로부터 7일 이내 청약철회를 요청할 수 있습니다. 디지털 콘텐츠 제공 개시 후에는 제한될 수 있으며, 중복 입금·서비스 미제공은 고객센터로 문의해 주세요.</p><p>입금 확인 전에는 유료 콘텐츠가 제공되지 않습니다. 정확한 적용 범위와 처리 일정은 <Link href="/legal/refund-policy" className="underline">환불정책 전문</Link>에서 확인하세요.</p></section>
      </>}
      {!paid && live && snapshot.tossUi === "widget" && <section className={styles.card} aria-label="카드결제 수단과 약관">
        <h2>결제수단 선택</h2><div id="saju-grade-payment-methods" /><div id="saju-grade-agreement" />
      </section>}
      <footer className={styles.business}>
        <p>{businessInfo.companyName} · 대표 {businessInfo.representative}<br />사업자등록번호 {businessInfo.businessNumber}<br />통신판매업 신고 {businessInfo.mailOrderNumber}<br />{businessInfo.address}</p>
        <p className="mt-3">고객센터 <a href={`mailto:${businessInfo.email}`}>{businessInfo.email}</a><br /><a href={`tel:${businessInfo.phone}`}>{businessInfo.phone}</a></p>
        <p className="mt-3">구매 전 공정거래위원회 조회에서 등록 내용과 판매자 신원을 직접 확인해 주세요.</p>
        <div className={styles.links}><a href="https://www.ftc.go.kr/bizCommPop.do?wrkr_no=2711302065" target="_blank" rel="noreferrer">공정위 사업자 정보 확인 ↗</a><Link href="/legal/terms">이용약관</Link><Link href="/legal/privacy">개인정보처리방침</Link><Link href="/legal/refund-policy">환불정책</Link></div>
      </footer>
      {!paid && <aside className={styles.sticky} aria-label="결제 진행">
        <p>{order ? "결제 확인 전까지 전체 풀이 잠금 유지" : `${won(SAJU_GRADE_PRICE)} · ${live ? "카드결제" : "무통장 입금"} · 확인 후 해금`}</p>
        {order?.method === "toss" ? <button className={styles.button} disabled={busy || !ready} onClick={() => {
          setBusy(true); void payCard(id, order).catch(err => setError(err.message)).finally(() => setBusy(false));
        }}>{busy ? "확인 중…" : "카드결제 진행"}</button> : reported ? <button className={styles.button} disabled={busy} onClick={() => {
          setBusy(true); void refresh(id).catch(err => setError(err.message)).finally(() => setBusy(false));
        }}>{busy ? "확인 중…" : "입금 확인 상태 조회"}</button> : <button className={styles.button}
          disabled={busy || !ready || (!order && (!consent || !depositor.trim()))}
          onClick={() => void act(order ? "deposit" : "order")}>
          {busy ? "처리 중…" : order ? "입금했어요 · 확인 요청" : ready ? (live ? "카드결제로 주문하기" : "무통장 입금으로 주문하기") : live ? "카드결제 준비 중" : "입금 계좌 준비 중"}
        </button>}
      </aside>}
    </>}
  </div>;
}
