"use client";

import { useEffect, useState } from "react";
import { resolveGradeUpsell, type GradeUpsellVariant } from "@/lib/saju/grade-upsell";

const COOKIE = "myr_grade_upsell_unit_v1";
export function useGradeUpsell(eligible: boolean) {
  const [variant, setVariant] = useState<GradeUpsellVariant>("control");
  useEffect(() => {
    if (!eligible) { setVariant("control"); return; }
    const override = new URLSearchParams(location.search).get("upsell");
    const enabled = process.env.NEXT_PUBLIC_SAJU_GRADE_UPSELL === "1";
    // With the rollout off, ordinary visits do not create experiment storage.
    if (!enabled || override === "control" || override === "variant") {
      setVariant(resolveGradeUpsell(enabled, override, ""));
      return;
    }
    let unit = "";
    try {
      unit = document.cookie.split("; ").find(item => item.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? "";
      if (!/^[a-zA-Z0-9-]{1,80}$/.test(unit)) {
        unit = crypto.randomUUID();
        document.cookie = `${COOKIE}=${unit}; Path=/; Max-Age=15552000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      }
    } catch { /* No usable storage: safely keep control. */ }
    setVariant(resolveGradeUpsell(enabled, override, unit));
  }, [eligible]);
  return variant;
}
