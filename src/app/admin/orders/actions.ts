"use server";

import { revalidatePath } from "next/cache";
import { requireAdminPassword } from "@/lib/admin-auth";
import { createServiceClient } from "@/lib/supabase/server";
import { deliverResultMail, mailForOrder } from "@/lib/result-mail";

/** 결과 메일을 손으로 다시 보낸다 — 주문에 적힌 주소로만. 보낸 결과는 같은 줄의 「결과 메일」 칸에 뜬다. */
export async function resendResultMail(form: FormData) {
  await requireAdminPassword("/admin/orders");
  const id = String(form.get("order") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const service = createServiceClient();
  const mail = await mailForOrder(service, id);
  // 1분 안에 두 번 누르면 한 통만 간다
  if (mail) await deliverResultMail(service, { ...mail, from: "admin", round: `a${Math.floor(Date.now() / 60_000)}` });
  revalidatePath("/admin/orders");
}
