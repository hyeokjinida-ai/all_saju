import type { ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SajuAnalysisResponse } from "@/lib/saju/saju-api";
import { afterBuyAge, afterBuyOn, afterBuyOrder } from "@/config/after-buy";
import { GUISIN_BUYER_PRICE, SAJU_GRADE_PRICE, gradeCouponPrice } from "@/config/saju-grade-checkout";
import { FamilyUpsellCard } from "@/components/products/FamilyUpsellCard";
import { GuisinCrossSell } from "./GuisinCrossSell";
import { GradeMgCard, GradeMgLine, GradeMgPastCard } from "./GradeMgCard";
import { afterBuyEnd, type AfterBuyCardSpec } from "./after-buy";
import { issueGradeCoupon, issueGuisinBuyerToken } from "@/lib/saju-grade/coupon";
import { guisinGhostPublic } from "@/lib/saju/guisin";
import { mgPastTeaserFor } from "@/lib/saju/mg-past-teaser";
import { mgSalePacks } from "@/lib/mg-sale";
import { MG_VOLUME_SLUGS } from "@/lib/saju/myeonggwa";

// 12/30 결과지 끝 산 뒤 카드 — 등급 결과지 끝(gradeEnd)·재물운 결과지 끝(wealthEnd)이 같이 쓴다. 서버에서만 부른다.
//   · 큰 카드는 하나: 산 사람 나이(서버에서만 센다 — 주소·기록에 안 싣는다)가 45세 이상이면 자식·가족, 45세 미만이면 귀신사주.
//   · 나머지는 한 줄 칸. 이미 산 것(had)·꺼진 카드·권할 수 없는 카드는 빠지고 다음 카드가 올라온다.
//   · 권하는 사주는 산 사람 본인 것(own=true)일 때만 귀신·명과학을 권한다. 가족 풀이 결과지(풀이 주인이 자식·식구)는 자식 카드(「다른 식구는」)만.
//   · 귀신 24,900원은 guisinPaidAt(그 손님이 등급을 산 결제 시각) + 24시간까지 — 서버가 서명한 표로만. 없으면 정가(39,900원).
const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

export type AfterBuyInput = {
  name: string | null; birth_date: string; birth_time: string | null; time_unknown: boolean | null; gender: string; calendar: string;
};

/** 12/30 지니사주 — 산 뒤 카드는 덤이다. 이미 산 것 찾기·카드 만들기가 오류를 던지면 카드만 빼고(undefined) 돈 낸 결과지는 그대로 연다.
 *  기록에는 어느 결과지인지와 오류 글만 남긴다(손님 이름·생일·이메일은 안 싣는다). */
export async function afterBuySafe<T>(at: "grade" | "wealth", make: () => Promise<T>): Promise<T | undefined> {
  try {
    return await make();
  } catch (error) {
    console.error(`[after-buy] ${at} 결과지 끝 카드를 못 만들어서 빼고 결과지만 연다:`, error instanceof Error ? error.message : String(error));
    return undefined;
  }
}

export async function afterBuyCards(service: SupabaseClient, o: {
  at: "grade" | "wealth";
  /** 권할 사주(이 결과지 주인). own=false 면 자식 카드만 쓴다 */
  input: AfterBuyInput | null;
  own: boolean;
  raw: SajuAnalysisResponse | null;
  /** 자식 카드 글을 「다른 식구는」으로(가족 풀이를 이미 산 손님) */
  again: boolean;
  /** 같은 손님이 같은 사주로 이미 산 것(boughtBefore 결과: slug → 결과지 id) */
  had: Record<string, string>;
  /** 가족 쿠폰에 「내 재물운」 세트를 붙일 등급 결과지 id(재물운을 아직 안 가진 손님만) */
  familyFrom?: string;
  mine: { tier: number | null; turn: { year: number; big: boolean } | null; leakYear: number | null };
  guisinPaidAt: string | null;
  email: string | null;
  now?: number;
  /** 개발 미리보기만 — DB 를 안 읽고 이 값으로(귀신 상품 행 · 명과학 판매 중인가) */
  preview?: { guisin: { id: string; price: number } | null; mg: boolean };
}): Promise<ReactNode | undefined> {
  const now = o.now ?? Date.now();
  const input = o.input;
  const order = o.own && input ? afterBuyOrder(afterBuyAge(input.birth_date, new Date(now))) : (["family"] as const);
  const prefill = input && {
    name: input.name, birthDate: input.birth_date, birthTime: input.birth_time, timeUnknown: !!input.time_unknown,
    gender: input.gender as "male" | "female", calendar: input.calendar as "solar" | "lunar",
  };

  const family: AfterBuyCardSpec | null = !afterBuyOn("family") ? null : (() => {
    const coupon = issueGradeCoupon("family", now, o.familyFrom);
    return {
      node: (placement: string) => <FamilyUpsellCard placement={placement} again={o.again} coupon={coupon} mine={o.mine} />,
      line: {
        label: o.again ? "다른 식구는 언제 트일까?" : "자식 앞길은 언제 트일까?",
        note: <>{o.again ? "식구" : "자식"} 사주 무료로 먼저 보기 · 다 보면 <s>{won(SAJU_GRADE_PRICE)}</s> <b>{won(gradeCouponPrice("family"))}</b></>,
      },
    };
  })();

  let guisin: AfterBuyCardSpec | null = null;
  if (afterBuyOn("guisin") && o.own && prefill && o.raw && !o.had["guisin-saju"]) {
    const { data: product } = o.preview ? { data: o.preview.guisin }
      : await service.from("products").select("id, price").eq("slug", "guisin-saju").eq("is_active", true).maybeSingle();
    if (product) {
      const offer = issueGuisinBuyerToken(o.guisinPaidAt, now);
      let ghost = null;
      try { ghost = guisinGhostPublic(o.raw, prefill.gender); } catch { ghost = null; } // 귀신 값을 못 만들어도 카드는 그림 칸 없이 선다
      const regular = product.price as number;
      guisin = {
        node: (placement: string) => <GuisinCrossSell placement={placement} ghost={ghost} productId={product.id as string} regular={regular}
          offer={offer} email={o.email} input={prefill} />,
        line: {
          label: "같은 사주로 하나 더 · 귀신사주",
          note: offer
            ? <>이놈 이름 들어보기 · 등급 보신 분만 <s>{won(regular)}</s> <b>{won(GUISIN_BUYER_PRICE)}</b></>
            : <>이놈 이름 들어보기 · <b>{won(regular)}</b></>,
        },
      };
    }
  }

  let mg: AfterBuyCardSpec | null = null;
  if (afterBuyOn("myeonggwa") && o.own && !MG_VOLUME_SLUGS.some((s) => o.had[s]) && (o.preview ? o.preview.mg : !!(await mgSalePacks(service)))) {
    const past = o.at === "grade" && prefill ? mgPastTeaserFor(prefill.gender, o.raw) : null;
    mg = {
      // 명과학 큰 카드는 12/29 자리 이름 그대로(grade-result-past · grade-result-line · wealth-result-end — 관리자 표 「명과학 길」과 같게), 한 줄을 펼친 것만 …-more
      node: (placement: string) => o.at === "wealth" ? <GradeMgCard placement={placement} top={0} />
        : past && prefill ? <GradeMgPastCard placement={placement.endsWith("-more") ? placement : "grade-result-past"} past={past} input={prefill} />
        : <GradeMgLine placement={placement.endsWith("-more") ? placement : "grade-result-line"} />,
      line: { label: "지나온 해부터 맞혀 보기", note: "명운록 명과학" },
    };
  }

  return afterBuyEnd({ at: o.at, order, cards: { family, guisin, myeonggwa: mg } });
}
