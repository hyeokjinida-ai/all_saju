import { z } from "zod";

const line = z.string().max(2000);
export const resultInput = z.object({
  sessionId: z.string().uuid(),
  name: z.string().max(60),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  birthTime: z.string().max(5),
  timeUnknown: z.boolean(),
  gender: z.enum(["male", "female"]),
  calendar: z.enum(["solar", "lunar"]),
  grade: z.object({
    typeName: line, typeLine: line, verdict: line,
    ilgan: z.object({ hanja: line, ko: line, element: line, strength: line }),
    ohaeng: z.array(z.object({ key: line, ko: line, hanja: line, count: z.number().int().min(0).max(8) })).length(5),
    potential: z.array(z.object({ key: line, label: line, score: z.number().min(0).max(100), percent: z.number().min(0).max(100).nullable() })).min(1).max(10),
    reasons: z.array(line).max(8), sinsal: z.array(line).max(30),
    daeunYears: z.array(z.number().int().min(1800).max(2300)).max(10).default([]),
  }),
});
export type GradeResultInput = z.infer<typeof resultInput>;
