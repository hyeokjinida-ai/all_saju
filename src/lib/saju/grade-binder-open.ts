// 결제 화면 첫 칸 — 무료 끝 「“{front} ██”」에서 가린 말 하나를 열어 준다(12/29 형님 「ㄱㄱ해봐」).
// 화면(클라이언트)이 import 하므로 여기엔 결제 전에 보여 줄 것만 둔다: 말버릇 나머지(rest) · 어떤 사람인지(who) · 「네 풀이 한 장」에 보일 둘째 말(next).
// ★ 「먼저 할 말」「하지 말 것」「어디서 만난 사람」은 유료 10장 답이라 이 파일에 넣지 않는다.
// 글은 서버 표(grade-binder.ts)와 글자까지 같아야 한다 — scripts/test-grade-binder-open.ts 가 맞춰 본다.
export type GradeBinderOpen = { front: string; rest: string; who: string; next: string };

const OPEN: GradeBinderOpen[] = [
  { front: "급한데", rest: "이번 한 번만", who: "어려울 때마다 제일 먼저 너한테 손 내미는 사람", next: "우리 사이에 뭘 그렇게 따져" },
  { front: "다 너", rest: "걱정돼서 하는 말이야", who: "널 아끼는 마음으로 새 출발을 자꾸 늦추는 윗사람", next: "그거 해서 뭐 하게" },
  { front: "이건 너", rest: "아니면 안 돼", who: "너를 믿는다며 일을 계속 얹어 주는 사람", next: "이번 것만 끝나면 챙겨 줄게" },
  { front: "이거 지금", rest: "아니면 늦어", who: "좋은 기회라며 같이 돈을 넣자고 하는 사람", next: "너만 믿고 시작한 거야" },
  { front: "오늘", rest: "잠깐만 나와", who: "만나기만 하면 네 일이 다 뒤로 밀리는 사람", next: "나만 보면 안 돼?" },
  { front: "지금도", rest: "괜찮은데 뭘 또 해", who: "늘 곁에 있어 고마운데, 새로 뭘 하려 하면 말리는 사람", next: "안 하던 거 하면 탈 나" },
  { front: "역시", rest: "너밖에 없다", who: "잘한다고 추켜세우면서 네 재주를 공짜로 쓰는 사람", next: "이것만 잠깐 봐 줄래?" },
];

/** 무료 결과가 준 앞 토막(grade.binderFront)으로 찾는다. 앞 토막이 없거나 모르는 값이면 null — 그때 결제 화면은 예전 첫 칸 그대로. */
export function gradeBinderOpen(front?: string | null): GradeBinderOpen | null {
  const f = (front ?? "").trim();
  return OPEN.find((x) => x.front === f) ?? null;
}
export const GRADE_BINDER_OPEN_COUNT = OPEN.length;
