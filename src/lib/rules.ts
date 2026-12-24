import type { Hypothesis, Rule, RuleId } from "./types";

export const RULES: Rule[] = [
  {
    id: "standard",
    name: "โหมดปกติ",
    shortName: "เรียง 4 ชนะ",
    description: "Connect 4 มาตรฐาน — เรียง 4 ตัวในแนวใดก็ได้แล้วชนะ",
    pattern: "line4",
    misere: false,
  },
  {
    id: "square",
    name: "เปลี่ยนกฎ: 2×2",
    shortName: "สี่เหลี่ยม 2×2 ชนะ",
    description: "วางหมากเป็นสี่เหลี่ยม 2×2 แล้วชนะ — เรียง 4 ตัวไม่นับ",
    pattern: "square2",
    misere: false,
  },
  {
    id: "misere",
    name: "เปลี่ยนกฎ: Misère",
    shortName: "เรียง 4 แล้วแพ้",
    description: "คนที่เรียง 4 ตัวครบก่อนเป็นฝ่ายแพ้",
    pattern: "line4",
    misere: true,
  },
  {
    id: "square-misere",
    name: "เปลี่ยนกฎ: 2×2 Misère",
    shortName: "2×2 แล้วแพ้",
    description: "คนที่ทำสี่เหลี่ยม 2×2 ครบก่อนเป็นฝ่ายแพ้",
    pattern: "square2",
    misere: true,
  },
];

export const HYPOTHESES: Hypothesis[] = [
  { id: "standard", pattern: "line4", misere: false, label: "เรียง 4 ตัวชนะ" },
  { id: "square", pattern: "square2", misere: false, label: "สี่เหลี่ยม 2×2 ชนะ" },
  { id: "misere", pattern: "line4", misere: true, label: "Misère: เรียง 4 แล้วแพ้" },
  {
    id: "square-misere",
    pattern: "square2",
    misere: true,
    label: "Misère: 2×2 แล้วแพ้",
  },
  { id: "line3", pattern: "line3", misere: false, label: "เรียง 3 ตัวชนะ" },
];

export const PRIOR: Record<string, number> = {
  standard: 0.62,
  square: 0.12,
  misere: 0.12,
  "square-misere": 0.06,
  line3: 0.08,
};

export function getRule(id: RuleId): Rule {
  const rule = RULES.find((item) => item.id === id);
  if (!rule) throw new Error(`Unknown rule: ${id}`);
  return rule;
}

export function hypothesisToRule(hypothesis: Hypothesis): Rule {
  return {
    id: (hypothesis.id === "line3" ? "standard" : hypothesis.id) as RuleId,
    name: hypothesis.label,
    shortName: hypothesis.label,
    description: hypothesis.label,
    pattern: hypothesis.pattern,
    misere: hypothesis.misere,
  };
}
