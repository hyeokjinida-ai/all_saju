import { confirmGradeDeposit, listGradeOrders } from "../src/lib/saju-grade/store";

async function main() {
  const [command, resultId, amount, reference] = process.argv.slice(2);
  if (command === "list") {
    console.table(await listGradeOrders());
    return;
  }
  if (command === "confirm" && resultId && amount && reference) {
    const order = await confirmGradeDeposit(resultId, Number(amount), reference);
    console.log(`${order.id}: ${order.status} (${order.amount}원)`);
    return;
  }
  throw new Error('사용법: npx tsx scripts/saju-grade-orders.ts list | confirm <결과ID> <실입금액> "은행 거래 확인 기록"');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
