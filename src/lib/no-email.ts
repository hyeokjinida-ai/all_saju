// 이메일 없이 만든 비회원 주문(12/23 형님 「이메일 결제 뒤로 옮겨」).
//
// orders 표에는 「회원 번호 아니면 이메일이 꼭 있어야 한다」는 제약(orders_user_or_guest)이 있다. 표를 고치지 않고,
// 이메일을 아직 안 받은 주문에는 주문마다 다른 표시 주소를 넣어 둔다. 결제 뒤 대기 화면에서 받은 주소로 바꾼다.
//   - .invalid 는 실제로 쓰일 수 없는 주소라 혹시 새어도 아무에게도 안 간다.
//   - 빈 글자나 같은 값으로 두지 않는다 — 「내 주문」은 이메일로도 찾으므로 남의 주문이 섞여 보일 수 있다.
import { MG_PACKS } from "@/config/myeonggwa";

const NO_EMAIL = "@no-email.invalid";

/** 이메일을 결제 뒤에 받는 상품 */
// 명과학 묶음(12/28)도 사주 등급처럼 결제 뒤 대기 화면에서 받는다.
export const EMAIL_LATER_SLUGS: readonly string[] = ["saju-grade", "guisin-saju", ...MG_PACKS.map((p) => p.slug)];

export const noEmailFor = (orderId: string) => `${orderId}${NO_EMAIL}`;

/** 손님이 적은 진짜 이메일만. 표시 주소·빈칸이면 null */
export function realEmail(value: string | null | undefined): string | null {
  const v = value?.trim();
  return v && !v.toLowerCase().endsWith(NO_EMAIL) ? v : null;
}
