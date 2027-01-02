// 12/31 결제 화면 강의 판(pay-lecture.ts) — 고르는 규칙 · 기록 값 · 값을 숨기는 조건 · 화면 코드 규칙. 네트워크·DB 없음.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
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
let lec80 = 0; for (let i = 0; i < 20000; i++) if (pickPayLecture({ search: "" }).view === "lec") lec80++; assert.ok(lec80 > 15600 && lec80 < 16400, `기본 비율(80%)로 굴리면 강의 판 80% 안팎 ${lec80}`);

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
assert.match(closed, /\{promise\}/);
// 1/2 가독성 — 강의 판 바의 약속 줄만 짧게(가운뎃점에서만 나뉜다), 지금 판 바는 그대로
const promiseDef = src.slice(src.indexOf("const promise = lec"), src.indexOf(";", src.indexOf("const promise = lec")));
assert.match(promiseDef, /<span>결제하면 바로 열려요 ·<\/span> <b>7일 안에 전액 환불<\/b>/, "강의 판 바 약속 줄");
assert.match(promiseDef, /: <p className=\{styles\.payPromise\} data-pay-promise>결제하면 <b>전체 풀이 15장<\/b>이 바로 열려요 · <b>7일 안에 전액 환불<\/b><\/p>/, "지금 판 바 약속 줄은 그대로");
assert.match(src, /<PayBar lec=\{lec\} /);
// 지금 판 순서(견본 → 목차 → 지금 보는 사람 → 환불 → 후기)와 강의 판 순서(후기 → 비교 → 견본 → 표지 → 지금 보는 사람 → 환불 → 목차)
const order = (block: string) => [...block.matchAll(/\{(reviewCard|sampleEl|liveRow|refundCard|tocCard|refundLec|tocLec)\}|<(PayCompare) \/>|data-pay-(reveal)/g)].map(m => m[1] ?? m[2] ?? m[3]);
const lecBlock = src.slice(src.indexOf("{lec ? <>"), src.indexOf("</> : <>"));
const nowBlock = src.slice(src.indexOf("</> : <>"), src.indexOf("</>}", src.indexOf("</> : <>")));
assert.deepEqual(order(lecBlock), ["reviewCard", "PayCompare", "sampleEl", "reveal", "liveRow", "refundLec", "tocLec"]);
assert.deepEqual(order(nowBlock), ["sampleEl", "tocCard", "liveRow", "refundCard", "reviewCard"]);
// 결제 단추를 누른 손님(실패 화면에서 돌아온 손님 포함)은 강의 판에서 바를 값으로 둔다 — 지금 판의 숨은 쿠폰 판정은 그대로 exitMark 로.
// 1/1 실패 화면에서 돌아온 손님은 판이 정해지기 전에 불리니 판을 보지 않고 남긴다(lecOpened 는 강의 판 바에만 쓰인다).
assert.match(src, /if \(action === "pay_button"\) setLecOpened\(cur => cur \|\| "back"\);\n    exitMark\(action\);/);
assert.equal((src.match(/\blecOpened\b/g) ?? []).length, 2, "lecOpened 는 선언과 강의 판 바(priceHidden)에만");
assert.match(src, /const priceHidden = payLecPriceHidden\(\{ lec, [^\n]*opened: !!lecOpened \}\);/);
// 1/1 견본 끝 표지 — 빠르게 내려 한 장면 만에 화면 위로 넘어가도 잡게 위쪽 여백은 크게, 아래쪽은 바 높이만큼(견본 전엔 안 펼침)
assert.match(src, /\{ rootMargin: `100000px 0px -\$\{barH\}px 0px` \}/, "표지 위쪽 여백 100000px · 아래쪽 바 높이");
// 시험 중엔 주문 기록에도 어느 판을 봤는지(pv) — 스위치가 꺼져 있으면 payLecTag 가 {} 라 지금 기록과 같다
assert.equal((src.match(/funnelPay\("order", (?:payLecTag\(lecPickRef\.current\)|\{[^\n]*\.\.\.payLecTag\(lecPickRef\.current\) \})\);/g) ?? []).length, 2, "주문 기록 두 곳에 pv");
// 비교 칸 글 — 다른 회사·챗GPT 이름, 지어낸 숫자(5·15·12 말고) 없음
const rows = src.slice(src.indexOf("const COMPARE_ROWS"), src.indexOf("function PayCompare"));
assert.doesNotMatch(rows, /GPT|챗|지피티|AI|천기문|청월|양반|점신|포스텔러/i);
const nums = [...rows.replace(/\/\*\*[\s\S]*?\*\//g, "").matchAll(/\d+/g)].map(m => m[0]);
assert.deepEqual([...new Set(nums)].sort(), ["15", "5"], `비교 칸 숫자 ${nums}`);
// 1/1 글 — 이 화면 손님은 방금 우리 무료 풀이를 보고 온 분이라 「공짜·무료 운세」라고 부르지 않는다(띠별 운세 이름 그대로)
const compareJsx = src.slice(src.indexOf("function PayCompare"), src.indexOf("const REVIEW_COUNT"));
assert.match(compareJsx, />띠별 운세랑<br \/><em>뭐가 다르냐고\?<\/em><\/h2>/);
assert.match(compareJsx, /<th scope="col">흔한 띠별 운세<\/th>/);
assert.doesNotMatch(compareJsx, /공짜|무료/, "비교 칸에 공짜·무료 운세가 남았다");
// 1/1 「글 절반·그림 크게」 — 비교는 세 줄만: 띠 하나 ↔ 태어난 해·달·날·시 / 몇 줄 ↔ 15장 / 오늘 하루 ↔ 5년, 그리고 열두 달
const rowPairs = [...rows.replace(/\/\*\*[\s\S]*?\*\//g, "").matchAll(/\["([^"]+)", "([^"]+)"\]/g)].map(m => [m[1], m[2]]);
assert.deepEqual(rowPairs, [["띠 하나", "태어난 해·달·날·시"], ["몇 줄", "15장"], ["오늘 하루", "5년, 그리고 열두 달"]]);
assert.doesNotMatch(rows.replace(/\/\*\*[\s\S]*?\*\//g, ""), /달마다 짚어요/);

// 1/1 디자인 — 모양은 강의 판에서만 바뀐다(지금 판 뿌리·견본·[미공개] 글자·결제 바는 그대로)
assert.match(src, /className=\{lec \? `\$\{styles\.page\} \$\{styles\.lecPage\}` : styles\.page\}/, "강의 판에서만 풀이집 모양");
assert.match(src, /book=\{lec\} \/>/, "견본 책장 모양도 강의 판에서만");
// 지금 판 목차·환불 카드는 35b8f71 모양 그대로(「[미공개]」 다섯 칸, 장식 그림 없음)
const tocOff = src.slice(src.indexOf("const tocCard"), src.indexOf("const liveRow"));
assert.equal((tocOff.match(/<td className=\{styles\.muted\}>\[미공개\]<\/td>/g) ?? []).length, 5, "지금 판 목차 [미공개] 다섯 칸");
assert.doesNotMatch(src.slice(src.indexOf("const tocCard"), src.indexOf("const tocLec")), /<img |NearImg|lecSeal|lecStamp/, "지금 판 카드에 강의 판 장식이 섞였다");
// 강의 판 글 — 환불 약속 뜻 그대로, 차례는 책등 다섯(부 이름만) + 아직 안 푼 네 가지, 봉인 권은 화면 읽기 글 「[미공개]」
const tocLec = src.slice(src.indexOf("const tocLec"), src.indexOf("const refundLec"));
const refundLec = src.slice(src.indexOf("const refundLec"), src.indexOf("const infoLec"));
const infoLec = src.slice(src.indexOf("const infoLec"), src.indexOf("const liveRow"));
assert.match(refundLec, /풀이가 와닿지 않으면,<br \/>낸 돈 전부 돌려드려요/);
assert.match(refundLec, /받고 7일 안에는<br \/>전액 환불/);
assert.match(refundLec, /카드 할부도 받아요/);
assert.match(tocLec, /두 장은 방금 봤어/);
assert.match(tocLec, /\[미공개\]/);
assert.match(tocLec, /GRADE_LOCK_HEAD/);
assert.match(tocLec, /한 번 결제로 평생 다시 열어 봐요/);
assert.match(infoLec, /결제 전에 한 번 더 봐 주세요/);
assert.match(infoLec, /markAction\("saju_info"\)/, "수정 단추 기록은 지금 판과 같다");
// 새 그림은 화면 가까이 왔을 때만 받는다(첫 화면에서 안 받음) — 강의 판 그림은 전부 NearImg
assert.ok(![...src.matchAll(/<img [^>]*\/products\/saju-grade\/[^>]*>/g)].some(m => /seal-myeong|lock-seal|pay-book/.test(m[0])), "강의 판 그림이 바로 받는 <img> 로 들어갔다");
assert.equal((src.match(/<NearImg /g) ?? []).length, 1, "강의 판 그림 하나(봉인) — 환불 도장은 그림이 아니라 글꼴 글자");
// 1/2 가독성 — 도장은 같은 붉은 도장 모양에 한글 「환불 약속」 두 줄(화면 읽기에선 장식), 비교 칸 이름표 둘, 책 더미 한 줄, 견본 「第 N 章」 없음
assert.match(refundLec, /<span className=\{styles\.lecStamp\} aria-hidden="true"><span className=\{styles\.lecStampText\}>환불<br \/>약속<\/span><\/span>/);
assert.doesNotMatch(src, /seal-myeong/);
assert.match(compareJsx, /compareSlipTag\}>띠별 운세</);
assert.match(compareJsx, /compareBookTag\}>내 사주 풀이</);
assert.match(tocLec, /lecPileNote\}>잠긴 네 권, 결제하면 바로 열려요</);
const sampleSrc = readFileSync("src/components/products/GradePaySample.tsx", "utf8");
assert.match(sampleSrc, /<NearImg [^>]*bookImg/, "견본 그림도 가까이 와서 받는다");
assert.doesNotMatch(sampleSrc, /bookCh/, "견본 「第 N 章」은 뺐다");
assert.doesNotMatch(sampleSrc.slice(sampleSrc.indexOf("function BookPage"), sampleSrc.indexOf("function SampleHead")), /\{no\}|章<\//, "책장 견본에 章 꼬리표가 남았다");
for (const k of ["y", "b", "l"]) for (const g of ["m", "f"]) {
  const n = statSync(`public/products/saju-grade/pay-book/${k}-${g}.webp`).size;
  assert.ok(n < 40_000, `pay-book/${k}-${g}.webp ${n}B`);
}
assert.match(src, /\$\{revealed \? ` \$\{styles\.barReveal\}` : ""\}/, "값 펼침 움직임은 값 없는 바에서 바뀔 때만");
const css = readFileSync("src/components/products/SajuGradePay.module.css", "utf8");
assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.barReveal > \* \{ animation: none; \} \}/, "움직임 줄이기면 값 펼침 움직임 없음");
assert.equal(PAY_LECTURE_SHARE, 80, "강의 판은 새 손님 80%에게 켠다(1/2 형님 「ㄱㄱ해봐」, 50 → 80) — 비율을 바꿀 때는 이 줄도 같이 바꾼다");
console.log(`통과 · 지금 비율 ${PAY_LECTURE_SHARE}%`);
