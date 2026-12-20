export function manualBank() {
  const bank = process.env.SAJU_GRADE_BANK_NAME?.trim() ?? "";
  const account = process.env.SAJU_GRADE_BANK_ACCOUNT?.trim() ?? "";
  const holder = process.env.SAJU_GRADE_BANK_HOLDER?.trim() ?? "";
  return { bank, account, holder, ready: !!(bank && account && holder) };
}
