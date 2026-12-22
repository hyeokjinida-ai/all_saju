// =====================================================
// 귀신사주 유료 결과지 v2 (W18, 2026-12-22 형님 「훑어 읽히게 · 말투 검수 · 간결하게 직관적으로」)
// =====================================================
// 편마다 같은 틀로 보여 준다:
//   할매 그림 + 말풍선 → 형광펜 결론 한 줄 → 할매 한마디(언제 + 무엇을) → 그라이 이래 해라(할 일 둘 · 하지 마라 하나)
//   → 찬찬히 더 들어 볼래(지금 본문, ★편만 펼친 채) → 다음 편에는
// 머리 줄은 생성 글의 첫머리에 `[말풍선] …` 꼴로 들어 있다(guisin-prompt.ts GUISIN_HEAD_FORMAT).
// 머리 줄이 없는 예전 결과지는 head 가 null 이고, 화면은 예전처럼 본문만 보여 준다.
//
// 화면에 박히는 고정 문구도 할매 사투리 반말이다(수정 1, 형님 「이 말투가 할매가 하는게 맞아?」).
// 검사기(guisin-check.ts)가 이 파일의 고정 문구에도 표준어 끝맺음과 글말 「~다.」 검사를 건다.

import { GUISIN_CHAPTERS } from "./guisin";
import { GUISIN_GHOST_LIST, GUISIN_GHOSTS, type GhostId } from "./guisin-ghosts";

/** 화면 고정 문구 — 딱지·버튼·제목. 표준어(~요·~니다)도, 글말 「~다.」도 안 된다. */
export const GUISIN_COPY = {
  busyTitle: "바쁘믄 이것만 봐라",
  word: "할매 한마디",
  todo: "그라이 이래 해라",
  dont: "이건 하지 마라",
  detail: "찬찬히 더 들어 볼래",
  next: "다음 편에는",
  nav: "다섯 갈래, 이제 펼쳐 봐라",
  ledger: "열 편 쉰 두 장",
  star: "★ 할매가 꼭 보라 카는 편",
  letter: "할매가 니한테 남기는 편지",
  pending: "할매가 아직 이 장을 적고 있데이. 쪼매 있다가 다시 열어 봐라.",
  partial: "아직 다 못 쓴 편이 있데이. 쪼매 있다가 다시 열어 봐라.",
} as const;

/** 「→ N편 보거래이」 */
export const guisinGo = (no: number) => `→ ${no}편 보거래이`;

/** ★편 — 판매에 제일 중요한 鬼(1편)·財(3편)·運(10편). 「찬찬히 더 들어 볼래」를 처음부터 펼쳐 둔다. */
export const GUISIN_STAR_CHAPTERS: readonly number[] = [1, 3, 10];

/** 편 끝 「다음 편에는」 — 다음 편이 무엇을 풀어 주는지 할매 말로 한 줄. 10편 뒤는 편지다. */
export const GUISIN_NEXT: Record<number, string> = {
  2: "그놈을 쫓지 말고 부리는 법, 할매가 알려 주꾸마.",
  3: "니 손에 쥘 돈이 얼마나 불어나는지 짚어 볼 끼다.",
  4: "지금 자리를 나갈지 버틸지 딱 갈라 주께.",
  5: "인연이 언제 들고 누가 오래 남는지 같이 보제.",
  6: "번쩍이는 기회가 진짜인지 헛것인지 단디 가려 보거래이.",
  7: "사람 놓치는 니 버릇, 여기서 끊어 내는 기라.",
  8: "니를 일으켜 줄 세 사람이 누군지 짚어 주꾸마.",
  9: "몸이 먼저 우는 때랑 막는 법을 일러 주께.",
  10: "니 판이 크게 벌어지는 해가 언제고? 할매가 콕 집어 주꾸마.",
};

/** 편마다 할매 장면 그림 — 있는 그림을 편 내용에 맞춰 놓았다(새로 뽑지 않음). pos 는 object-position. */
export type GuisinScene = { src: string; alt: string; pos?: string };
export const GUISIN_SCENES: Record<number, GuisinScene> = {
  1: { src: "/products/guisin-saju/paid/ch01_point.webp", alt: "촛불 앞에서 손님 어깨 너머를 손가락으로 짚는 할매", pos: "50% 30%" },
  2: { src: "/products/guisin-saju/halmae_scene_bujeok.webp", alt: "부적 종이를 들어 보이는 할매", pos: "50% 25%" },
  3: { src: "/products/guisin-saju/paid/ch03_money.webp", alt: "촛불 옆 지폐 다발에서 한 장을 집는 할매 손", pos: "50% 45%" },
  4: { src: "/products/guisin-saju/halmae_scene_yard.webp", alt: "한옥 문간에 서서 바깥을 보는 할매", pos: "50% 20%" },
  5: { src: "/products/guisin-saju/halmae_scene_window.webp", alt: "창빛 아래 옆을 보며 웃는 할매", pos: "50% 30%" },
  6: { src: "/products/guisin-saju/paid/ch06_stern.webp", alt: "손가락을 세우고 단단히 이르는 할매", pos: "50% 22%" },
  7: { src: "/products/guisin-saju/halmae_scene_back.webp", alt: "마당을 걸어 나가는 할매 뒷모습", pos: "50% 40%" },
  8: { src: "/products/guisin-saju/paid/ch08_table.webp", alt: "상을 사이에 두고 손님과 마주 앉은 할매", pos: "50% 25%" },
  9: { src: "/products/guisin-saju/halmae_scene_candle.webp", alt: "밤에 촛불을 들고 앉은 할매", pos: "50% 25%" },
  10: { src: "/products/guisin-saju/paid/ch10_candle.webp", alt: "제삿상 촛불에 불을 옮겨 붙이는 할매", pos: "50% 30%" },
};
export const GUISIN_LETTER_SCENE: GuisinScene = { src: "/products/guisin-saju/halmae_scene_threequarter.webp", alt: "반쯤 돌아앉아 웃는 할매", pos: "50% 25%" };

// ── 수정 3(2026-12-22 형님 확정): 원조 입구 + 한밤 옛 메신저 ─────────────────────────
// 아래 문구는 할매 말이 아니다 — 입구(옮긴 이)·시스템 줄·손님 말이라 검사기의 할매 말투 검사를 걸지 않는다.

/** 입구 타원 영정 — 원래 할매 사진을 흑백·살짝 세피아로(형님 결정: 새 영정 사진은 얼굴이 달라 안 씀). */
export const GUISIN_PORTRAIT: GuisinScene = { src: "/products/guisin-saju/halmae.webp", alt: "안도순 할매 영정 사진", pos: "50% 25%" };

/** 입구 명조 넉 줄 + 작은 줄 */
export const GUISIN_GATE = {
  lines: ["이 대화는", "1990년대 경북 봉화에서", "귀신 붙은 사주를 짚어 내던", "안도순 할매의 생전 풀이를 받아 옮긴 것입니다."],
  small: "할매는 손님 사주에 붙은 「그놈」을 이름으로 불렀습니다.",
} as const;

/** 메신저 창 시스템 줄·단추 */
export const GUISIN_SYS = {
  windowTitle: "봉화할매 - 대화 (1:1)",
  halmae: "봉화할매",
  offline: "상대방이 오프라인이라 쪽지로 전달됩니다.",
  tenLater: "― 10분 뒤 ―",
  firstWord: "왔나",
  typing: "봉화할매 님이 글을 쓰고 있습니다…",
  reconnect: "연결이 잠시 끊겼습니다. 다시 연결 중…",
  later: "― 20분 뒤 ―",
  photo: "봉화할매 님이 사진을 보냈습니다.",
  chart: "봉화할매 님이 사주표를 보냈습니다.",
  chartOpen: "사주표 열어 보기 ▽",
  more: "지난 대화 보기 ▽",
  left: "봉화할매 님이 대화창을 나갔습니다.",
  next: "다음 편 보기 ▶",
  prev: "지난 대화 보기",
  inbox: "쪽지함",
} as const;

/** 편 머리 뒤 손님 맞장구 — 편마다 다르게(1~10편) */
export const GUISIN_ASK: Record<number, string> = {
  1: "왜요..?",
  2: "쫓아내면 안 돼요?",
  3: "진짜요..? 얼마나요?",
  4: "지금 그만두면 안 돼요?",
  5: "그 사람 언제 와요?",
  6: "요즘 솔깃한 얘기가 하나 있긴 해요..",
  7: "저 왜 자꾸 그래요..?",
  8: "그게 누군데요?",
  9: "어디가 아픈데요..?",
  10: "저 언제 풀려요?",
};

/** 편 앞에 「사진을 보냈습니다」로 그림을 보내는 편 — 나머지 편 앞에는 시스템 줄을 돌려 쓴다. */
export const GUISIN_PHOTO_CHAPTERS: readonly number[] = [1, 3, 6, 8, 10];

/** 생성 글 머리 줄의 꼬리표. 순서는 화면 순서와 같다. */
export const GUISIN_HEAD_TAGS = ["말풍선", "결론", "한마디", "할 일", "하지 마라"] as const;
type HeadTag = (typeof GUISIN_HEAD_TAGS)[number];

export type GuisinHead = {
  bubbles: string[];
  conclusion: string;
  word: string;
  dos: string[];
  donts: string[];
};

export type GuisinChapterParts = {
  /** 「鬼 니 발목 잡은 그놈」 같은 갈래 딱지(코드가 넣는 줄) */
  label: string | null;
  /** 머리 줄이 하나도 없으면 null — 예전 결과지 */
  head: GuisinHead | null;
  /** 찬찬히 더 들어 볼래 — 굵은 소제목으로 나뉜 지금 본문 */
  detail: string;
};

const HEAD_LINE = /^\s*(?:[-*>]\s*)?(?:\*\*)?\s*\[(말풍선|결론|한마디|할\s?일|하지\s?마라)\]\s*(?:\*\*)?\s*[:：]?\s*(.*?)\s*$/;
const LABEL_LINE = /^\s*[鬼欲情財運]\s+\S/;

/** 머리 줄 값 다듬기 — 감싼 따옴표·형광펜·굵게를 벗긴다(형광펜은 화면이 결론에 칠한다). */
function cleanValue(v: string): string {
  return v
    .replace(/^\*\*|\*\*$/g, "")
    .replace(/==/g, "")
    .replace(/\*\*/g, "")
    .replace(/^[「"“'‘]+|[」"”'’]+$/g, "")
    .trim();
}

/** 편 본문(### 줄 뒤) → 갈래 딱지 · 머리 줄 · 자세한 본문 */
export function parseGuisinChapter(body: string): GuisinChapterParts {
  let label: string | null = null;
  const head: Record<HeadTag, string[]> = { 말풍선: [], 결론: [], 한마디: [], "할 일": [], "하지 마라": [] };
  let found = 0;
  const rest: string[] = [];
  for (const raw of body.split("\n")) {
    const line = raw.replace(/\r$/, "");
    const m = line.match(HEAD_LINE);
    if (m) {
      const tag = m[1].replace(/\s/g, "") === "할일" ? "할 일" : m[1].replace(/\s/g, "") === "하지마라" ? "하지 마라" : (m[1] as HeadTag);
      const value = cleanValue(m[2]);
      if (value) {
        head[tag].push(value);
        found++;
      }
      continue;
    }
    if (!label && !rest.some((r) => r.trim()) && LABEL_LINE.test(line)) {
      label = line.trim();
      continue;
    }
    rest.push(line);
  }
  const detail = rest.join("\n").replace(/^\s*(?:---+\s*)?\n/, "").trim();
  if (!found) return { label, head: null, detail };
  return {
    label,
    head: {
      bubbles: head.말풍선.slice(0, 2),
      conclusion: head.결론[0] ?? "",
      word: head.한마디[0] ?? "",
      dos: head["할 일"].slice(0, 2),
      donts: head["하지 마라"].slice(0, 1),
    },
    detail,
  };
}

/** 「바쁘믄 이것만 봐라」 세 줄 — 그놈 정체(1편 결론) · 조심할 때(6편 한마디) · 지금 할 한 가지(10편 한마디) */
export const GUISIN_BUSY_SOURCES: { no: number; field: "conclusion" | "word" }[] = [
  { no: 1, field: "conclusion" },
  { no: 6, field: "word" },
  { no: 10, field: "word" },
];

export function guisinBusyLines(heads: (GuisinHead | null)[]): { text: string; no: number }[] {
  const out: { text: string; no: number }[] = [];
  for (const src of GUISIN_BUSY_SOURCES) {
    const h = heads[src.no - 1];
    const text = h?.[src.field]?.trim();
    if (text) out.push({ text, no: src.no });
  }
  return out;
}

/** 편 제목 — 화면·검사기가 같이 쓴다 */
export const guisinChapterTitle = (no: number) => GUISIN_CHAPTERS[no - 1]?.title ?? "";

// ── W28(2026-12-22 형님 「야 이거 왜 귀신사주에서도 또 쓰는 거야?」): 결제 뒤 대기 화면 ─────────────
/** 귀신사주 유료 상품 slug — 결제 뒤 대기 화면이 이 값으로 할매 화면을 고른다. */
export const GUISIN_PAID_SLUG = "guisin-saju";

/**
 * 결제 뒤 대기 화면의 할매 말(GuisinAnalyzingScreen). 고정 문구라 검사기 말투 검사(fixedCopyIssues)에 들어간다.
 * - 그놈 이름은 아직 안 부른다 — 이름은 1편에서 처음 나온다.
 * - 원조(토속사주) 실측 글과 공백 뺀 한글 8글자·6글자 겹침 0(W28 `D:\saju_funnel_1222\로딩\W28\_scripts\overlap.py`).
 * 단계: open(장부 펴기) → face(1·2편, 그놈 생김새) → write(3~9편) → last(10편) → slow(65초 넘으면).
 */
export const GUISIN_WAIT = {
  paid: "복채 잘 받았데이.",
  title: "할매가 니 장부 적는 중…",
  open: "가만 있거라. 니 난 날부터 펴 놓고 묵은 장부 꺼내 오꾸마.",
  face: "니 어깨 너머에 뭐가 섰는지, 그놈 낯짝부터 찬찬히 뜯어보는 중이데이.",
  write: "인자 열 편을 한 장씩 적어 내려간데이. 붓 놓을 때꺼정 쪼매만 참아래이.",
  last: "거진 다 됐데이. 끝 장에 할매 도장만 꾹 찍으믄 된다카이.",
  slow: "오늘따라 할매 손이 더디데이. 쪼매만 더 기다리래이.",
  close: "창 닫아도 괜찮데이. 적어 둔 장부는 할매가 단디 챙겨 두꾸마.",
  writing: "적는 중",
} as const;

// ── 수정 4(2026-12-22 형님 「이걸로도」): 2000년대 음침한 개인 홈페이지 판(?look=hp) ─────────────
// 메신저 판과 같은 글을 다른 껍데기로 보여 준다. 아래는 홈페이지 꾸밈 문구라 할매 말투 검사 밖이다.
export type GuisinLook = "messenger" | "hp";
export const guisinLook = (v: string | string[] | undefined | null): GuisinLook => (v === "hp" ? "hp" : "messenger");

export const GUISIN_HP = {
  marquee: "◆◆ 함부로 남한테 보여주지 마라 ◆◆ 이 장부는 니 하나만 보는 기라 ",
  title: "鬼 神 帳 簿",
  site: "봉화 안도순 할매 귀신장부",
  visitors: "다녀간 사람",
  counter: "0004441",
  ledger: "님 장부",
  ghost: "▶ 그놈 : ",
  updated: "최종 수정",
  by: "- 할매",
  when: "언제",
  doIt: "해라",
  dont: "마라",
  index: "목차",
  chartOpen: "사주표 열어 보기 ▽",
  footer: "이 페이지는 800×600에 맞춰져 있습니다 · 무단 복제 금지",
} as const;

/** W24 귀신 열두 종 — 1편 결론에 사전 귀신 이름이 들어 있으면 「▶ {이름} : {버릇}」 줄로 쓴다.
 *  명식으로 고른 귀신(knownId)이 결론에 있으면 그것, 없으면 결론에 든 이름을 사전에서 찾는다.
 *  사전 이전에 생성된 옛 결과지(이름이 없는 결론)는 null → 화면이 예전 「▶ 그놈 : …」 줄을 그대로 쓴다. */
export function guisinGhostLabel(conclusion: string | null | undefined, knownId?: GhostId | null): { name: string; habit: string } | null {
  const c = (conclusion ?? "").trim();
  if (!c) return null;
  const known = knownId ? GUISIN_GHOSTS[knownId] : null;
  if (known && c.includes(known.name)) return { name: known.name, habit: known.habit };
  const hit = [...GUISIN_GHOST_LIST].sort((a, b) => b.name.length - a.name.length).find((g) => c.includes(g.name));
  return hit ? { name: hit.name, habit: hit.habit } : null;
}

/** 1편 결론 「니 사주에 붙은 놈은 끝난 걸 못 끊는 버릇이데이.」 → 「끝난 걸 못 끊는 버릇」(홈페이지 판 「▶ 그놈 :」 줄) */
export function guisinGhostName(conclusion: string | null | undefined): string {
  const c = (conclusion ?? "").trim().replace(/[.!。]+$/, "");
  const m = c.match(/놈은\s*(.+?)(?:이데이|데이|이다|이제|인 기라|기라|다)?$/);
  return (m?.[1] ?? c).trim();
}
