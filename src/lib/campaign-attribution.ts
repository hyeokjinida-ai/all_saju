// Campaign labels only. Never copy arbitrary URL parameters or saju input.
export const CAMPAIGN_KEY = "mr_campaign";
export const UTM_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
export type CampaignAttribution = Partial<Record<(typeof UTM_FIELDS)[number], string>>;
let memory: CampaignAttribution = {};

export function sanitizeCampaign(value: unknown): CampaignAttribution {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: CampaignAttribution = {};
  for (const key of UTM_FIELDS) {
    const label = (value as Record<string, unknown>)[key];
    if (typeof label === "string" && /^[a-zA-Z0-9_.|~-]{1,80}$/.test(label)) result[key] = label;
  }
  return result;
}

// Last tagged visit within this tab wins; untagged internal navigation preserves it.
export function captureCampaign(): CampaignAttribution {
  if (typeof window === "undefined") return {};
  let saved = memory;
  try { saved = sanitizeCampaign(JSON.parse(sessionStorage.getItem(CAMPAIGN_KEY) ?? "{}")); } catch { /* memory fallback */ }
  const incoming = sanitizeCampaign(Object.fromEntries(new URLSearchParams(location.search)));
  memory = Object.keys(incoming).length ? incoming : saved;
  try { sessionStorage.setItem(CAMPAIGN_KEY, JSON.stringify(memory)); } catch { /* private browsing */ }
  return { ...memory };
}
