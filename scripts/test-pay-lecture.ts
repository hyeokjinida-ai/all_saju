// 12/31 결제 화면 강의 판(pay-lecture.ts) — 고르는 규칙 · 기록 값 · 값을 숨기는 조건 · 화면 코드 규칙. 네트워크·DB 없음.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PAY_LECTURE_SHARE, payLecPriceHidden, payLecTag, pickPayLecture } from "@/lib/saju-grade/pay-lecture";
import { PAY_LOOK_POINTS, PAY_STEPS } from "@/lib/funnel-points";

// ── 고르기
const at = (search: string, o: Partial<Parameters<typeof pickPayLecture>[0]> = {}) => pickPayLecture({ search, share: 50, roll: () => .1, ...o });
assert.deepEqual(at(""), { view: "lec", test: true, save: "lec" });
assert.deepEqual(at("", { roll: () => .7 }), { view: "now", test: true, save: "now" });
assert.deepEqual(at("", { stored: "now" }), { view: "now", test: true }, "한 번 정한 기기는 그대로");
assert.deepEqual(at("", { stored: "lec", roll: () => .99 }), { view: "lec", test: true });
assert.deepEqual(at("", { share: 0, stored: "lec" }), { view: "now", test: false }, "0이면 정해 둔 기기도 지금 판");
assert.deepEqual(at("", { share: 0 }), { view: "now", test: false });
assert.deepEqual(at("?pay=lec", { share: 0 }), { view: "lec", test: false }, "미리 보기 주소는 꺼져 있어도 보이고 기록·저장은 없다");
assert.deepEqual(at("?pay=now", { stored: "lec" }), { view: "now", test: false });
assert.deepEqual(at("?pay=xx", { share: 0 }), { view: "now", test: false });
assert.deepEqual(at("", { stored: "뭐" }).save, "lec", "모르는 값은 새로 굴린다");
assert.deepEqual(at("", { share: 100, roll: () => .999 }).view, "lec");
let lec = 0; for (let i = 0; i < 20000; i++) if (pickPayLecture({ search: "", share: 50 }).view === "lec") lec++;
assert.ok(lec > 9600 && lec < 10400, `반반 ${lec}`);

// ── 기록 값: 시험 밖(꺼짐·미리 보기)이면 아무것도 안 붙는다 = 지금 기록 그대로
assert.deepEqual(payLecTag(null), {});
assert.deepEqual(payLecTag({ view: "lec", test: false }), {});
assert.deepEqual(payLecTag({ view: "lec", test: true }), { pv: "lec" });
assert.deepEqual(payLecTag({ view: "now", test: true }), { pv: "now" });
assert.ok((PAY_STEPS as readonly string[]).includes("price_open"));
assert.ok(PAY_LOOK_POINTS["saju-grade"].some(p => p.code === "compare" && p.sel === "[data-pay-compare]"));

// ── 값을 숨기는 조건 — 강의 판 + 아직 값을 안 본 손님만
const base = { lec: true, couponKind: null, exitShown: false, revisit: false, opened: false };
assert.equal(payLecPriceHidden(base), true);
assert.equal(payLecPriceHidden({ ...base, lec: false }), false, "지금 판은 늘 값");
for (const kind of ["exit", "revisit", "landing", "family"]) assert.equal(payLecPriceHidden({ ...base, couponKind: kind }), false, `쿠폰 ${kind} 손님은 처음부터 값`);
assert.equal(payLecPriceHidden({ ...base, exitShown: true }), false, "머뭇거림 쿠폰 창·알약이 뜨면 값");
assert.equal(payLecPriceHidden({ ...base, revisit: true }), false, "다시 온 손님 선물 띠가 있으면 값");
assert.equal(payLecPriceHidden({ ...base, opened: true }), false, "견본을 지났거나 단추를 눌렀거나 결제창에서 돌아오면 값");

// ── 화면 코드 규칙(소스 검사)
const src = readFileSync("src/components/products/SajuGradePay.tsx", "utf8").replace(/\r\n/g, "\n");
// 값 없는 바: 결제 단추·결제수단·금액이 없다(값을 보기 전엔 결제를 못 누른다)
const closed = src.slice(src.indexOf("if (hidePrice) return ("), src.indexOf("  return (\n", src.indexOf("if (hidePrice) return (")));
assert.ok(closed.length > 50, "값 없는 바를 못 찾음");
assert.doesNotMatch(closed, /onPay\b|EasyPayButtons|won\(|price|data-grade-pay-btn/, "값 없는 바에 결제 단추·값이 섞였다");
assert.match(closed, /onClick=\{onOpen\}/);
assert.match(closed, /전체 풀이 15장.*7일 안에 전액 환불/);
// 지금 판 순서(견본 → 목차 → 지금 보는 사람 → 환불 → 후기)와 강의 판 순서(후기 → 비교 → 견본 → 표지 → 지금 보는 사람 → 환불 → 목차)
const order = (block: string) => [...block.matchAll(/\{(reviewCard|sampleEl|liveRow|refundCard|tocCard)\}|<(PayCompare) \/>|data-pay-(reveal)/g)].map(m => m[1] ?? m[2] ?? m[3]);
const lecBlock = src.slice(src.indexOf("{lec ? <>"), src.indexOf("</> : <>"));
const nowBlock = src.slice(src.indexOf("</> : <>"), src.indexOf("</>}", src.indexOf("</> : <>")));
assert.deepEqual(order(lecBlock), ["reviewCard", "PayCompare", "sampleEl", "reveal", "liveRow", "refundCard", "tocCard"]);
assert.deepEqual(order(nowBlock), ["sampleEl", "tocCard", "liveRow", "refundCard", "reviewCard"]);
// 결제 단추를 누른 손님(실패 화면에서 돌아온 손님 포함)은 강의 판에서만 바를 값으로 둔다 — 지금 판의 숨은 쿠폰 판정은 그대로 exitMark 로
assert.match(src, /if \(action === "pay_button" && lecPickRef\.current\?\.view === "lec"\) setLecOpened\(cur => cur \|\| "back"\);\n    exitMark\(action\);/);
// 시험 중엔 주문 기록에도 어느 판을 봤는지(pv) — 스위치가 꺼져 있으면 payLecTag 가 {} 라 지금 기록과 같다
assert.equal((src.match(/funnelPay\("order", (?:payLecTag\(lecPickRef\.current\)|\{[^\n]*\.\.\.payLecTag\(lecPickRef\.current\) \})\);/g) ?? []).length, 2, "주문 기록 두 곳에 pv");
// 비교 칸 글 — 다른 회사·챗GPT 이름, 지어낸 숫자(5·15·12 말고) 없음
const rows = src.slice(src.indexOf("const COMPARE_ROWS"), src.indexOf("function PayCompare"));
assert.doesNotMatch(rows, /GPT|챗|지피티|AI|천기문|청월|양반|점신|포스텔러/i);
const nums = [...rows.replace(/\/\*\*[\s\S]*?\*\//g, "").matchAll(/\d+/g)].map(m => m[0]);
assert.deepEqual([...new Set(nums)].sort(), ["15", "5"], `비교 칸 숫자 ${nums}`);
assert.match(rows, /5부 15장/);
// 1/1 글 — 이 화면 손님은 방금 우리 무료 풀이를 보고 온 분이라 「공짜·무료 운세」라고 부르지 않는다(띠별 운세 이름 그대로)
const compareJsx = src.slice(src.indexOf("function PayCompare"), src.indexOf("const REVIEW_COUNT"));
assert.match(compareJsx, />띠별 운세랑<br \/><em>뭐가 다르냐고\?<\/em><\/h2>/);
assert.match(compareJsx, /<th scope="col">흔한 띠별 운세<\/th>/);
assert.doesNotMatch(compareJsx, /공짜|무료/, "비교 칸에 공짜·무료 운세가 남았다");
// 1/1 셋째 줄 — 6장은 열두 달에 추진·점검·피함 표시만 있고 달별 풀이 글은 없다 → 「달마다 짚어요」 대신 6장 제목 말 그대로
// 1/1 디자인 — 글은 그대로, 「열두 달은」 한 줄만 짧게 떨어지지 않게 줄나눔만 고르게
assert.ok(rows.includes('"앞으로 5년은 해마다,\\n열두 달은 좋은 달·\\n피할 달로 짚어요"'), "셋째 줄 글");
assert.doesNotMatch(rows.replace(/\/\*\*[\s\S]*?\*\//g, ""), /달마다 짚어요/);

// 1/1 디자인 — 모양은 강의 판에서만 바뀐다(지금 판 뿌리·견본·[미공개] 글자·결제 바는 그대로)
assert.match(src, /className=\{lec \? `\$\{styles\.page\} \$\{styles\.lecPage\}` : styles\.page\}/, "강의 판에서만 풀이집 모양");
assert.match(src, /book=\{lec\} \/>/, "견본 책장 모양도 강의 판에서만");
assert.match(src, /const locked = lec \? <span className=\{styles\.lecSeal\}>.*<span className=\{styles\.srOnly\}>\[미공개\]<\/span><\/span> : "\[미공개\]";/, "봉인 표시는 강의 판만, 화면 읽기 글 「[미공개]」는 남긴다");
assert.equal((src.match(/\{lec && <img /g) ?? []).length, 3, "강의 판 장식 그림 셋(차례 장식·증서 장식·도장)");
assert.ok(!/<img [^>]*\/products\/saju-grade\/(seal-myeong|ornament-divider|lock-seal)[^>]*>/.test(src.replace(/loading="lazy"/g, "")) || [...src.matchAll(/<img [^>]*\/products\/saju-grade\/(seal-myeong|ornament-divider|lock-seal)[^>]*>/g)].every(m => m[0].includes('loading="lazy"')), "새 장식 그림은 늦게 받는다");
assert.match(src, /\$\{revealed \? ` \$\{styles\.barReveal\}` : ""\}/, "값 펼침 움직임은 값 없는 바에서 바뀔 때만");
const css = readFileSync("src/components/products/SajuGradePay.module.css", "utf8");
assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.barReveal > \* \{ animation: none; \} \}/, "움직임 줄이기면 값 펼침 움직임 없음");
assert.equal(PAY_LECTURE_SHARE, 0, "강의 판은 형님 확인 전까지 꺼 둔다(12/31 「그림으로 먼저」) — 켤 때는 이 줄도 같이 바꾼다");
console.log(`통과 · 지금 비율 ${PAY_LECTURE_SHARE}%`);
