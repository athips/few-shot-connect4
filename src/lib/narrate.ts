import { confidence, mapHypothesis, pct } from "./belief";
import { patternLabel, playerLabel } from "./game";
import type { Belief, Player, Rule } from "./types";
import type { Observation } from "./belief";

export function openingThought(belief: Belief): string {
  const top = mapHypothesis(belief);
  if (top.id === "standard" && confidence(belief) < 0.75) {
    return `ยังเดากฎไม่ได้ — ทดลองวางหมากเพื่อเก็บข้อมูล (สมมติฐานนำ: ${top.label} ${pct(confidence(belief))})`;
  }
  if (confidence(belief) < 0.55) {
    return `ยังไม่ชี้ขาดระหว่างกฎใกล้เคียง — เล่นตามสมมติฐานนำ “${top.label}” (${pct(confidence(belief))})`;
  }
  return `ใช้สมมติฐานที่อัปเดตแล้ว: ${top.label} (ความมั่นใจ ${pct(confidence(belief))})`;
}

export function explainObservation(
  before: Belief,
  after: Belief,
  observation: Observation,
  agent: Player,
  trueRule: Rule,
): string | null {
  const prev = mapHypothesis(before);
  const next = mapHypothesis(after);
  const conf = pct(confidence(after));
  const who = observation.mover === agent ? "Agent" : "คู่แข่ง";

  if (observation.over && !observation.draw) {
    const hitSquare =
      trueRule.pattern === "square2" ||
      next.pattern === "square2";
    const shape = hitSquare ? "รูปทรง 2×2" : patternLabel(trueRule.pattern);
    const winnerText =
      observation.winner === observation.mover ? "ชนะ" : "แพ้";
    if (prev.id !== next.id || confidence(after) - confidence(before) > 0.12) {
      return `สังเกตว่า${who}${winnerText}ด้วย${shape} → อัปเดตสมมติฐานกฎใหม่: ${next.label} (ความมั่นใจ ${conf})`;
    }
    return `เกมจบโดย${playerLabel(observation.winner as Player)}เป็นฝ่ายชนะ — คงสมมติฐาน ${next.label} (${conf})`;
  }

  if (!observation.over && prev.id !== next.id) {
    return `ตานี้ไม่จบเกม ทั้งที่เกิดแพทเทิร์นของสมมติฐานเดิม → ตัด “${prev.label}” แล้วหันไปที่ “${next.label}” (${conf})`;
  }

  if (!observation.over && confidence(after) - confidence(before) >= 0.08) {
    return `หลักฐานใหม่สอดคล้องกับ “${next.label}” มากขึ้น (ความมั่นใจ ${conf})`;
  }

  return null;
}

export function baselineThought(turn: number): string {
  if (turn <= 1) {
    return "Baseline ยึดกฎเดิม: พยายามเรียง 4 ตัว และยังไม่ตรวจว่ารูปทรงอื่นอาจเป็นเงื่อนไขชนะ";
  }
  return "Baseline ยังค้นหาด้วยกฎเรียง 4 ตัว — ถ้ากฎจริงเปลี่ยน จะบล็อกผิดจุดและแพ้ซ้ำ";
}
