"use client";

import { useEffect } from "react";
import { captureCampaign } from "@/lib/campaign-attribution";

// The getter can also be called immediately before creating an order.
export function useCampaignAttribution() {
  useEffect(() => { captureCampaign(); }, []);
  return captureCampaign;
}
