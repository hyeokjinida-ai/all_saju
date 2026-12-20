import { buildSajuGrade } from "../src/lib/saju/grade";
import { potentialSamples, scoreStats } from "./fixtures/grade-potential-samples";
const samples = potentialSamples();
console.log(JSON.stringify({ reports: samples.length, before: scoreStats(samples.flatMap(s => s.legacy)),
  after: scoreStats(samples.flatMap(s => buildSajuGrade(s).potential.map(p => p.score))) }, null, 2));
