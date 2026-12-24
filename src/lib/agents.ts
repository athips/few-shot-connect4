import { confidence, mapHypothesis, pct } from "./belief";
import { mctsMove } from "./mcts";
import { getRule, hypothesisToRule } from "./rules";
import type {
  AgentKind,
  Belief,
  Board,
  Player,
  Rule,
  ThinkResult,
} from "./types";

const STANDARD = getRule("standard");

export function chooseMove(
  kind: AgentKind,
  board: Board,
  player: Player,
  belief: Belief,
  simulations: number,
): ThinkResult {
  if (kind === "baseline") {
    const result = mctsMove(board, player, STANDARD, simulations);
    return {
      ...result,
      assumedRule: STANDARD.shortName,
      reason: result.blocked
        ? "Baseline ยังบล็อกเฉพาะการเรียง 4 ตัวตามกฎเดิม"
        : result.winNow
          ? "Baseline พยายามเรียง 4 ตัวตามกฎเดิม"
          : "Baseline ค้นหาด้วย MCTS โดยยึดกฎเรียง 4 ตัว",
    };
  }

  const hypothesis = mapHypothesis(belief);
  const assumed = hypothesisToRule(hypothesis);
  const result = mctsMove(board, player, assumed, simulations);
  const conf = pct(confidence(belief));

  if (confidence(belief) < 0.55) {
    return {
      ...result,
      assumedRule: assumed.shortName,
      reason: `ยังไม่มั่นใจกฎ (${conf}) — ทดลองวางหมากเพื่อเก็บข้อมูล ภายใต้สมมติฐาน “${hypothesis.label}”`,
    };
  }

  if (result.blocked) {
    return {
      ...result,
      reason: `ปรับแผน Search (MCTS) ตามกฎใหม่แล้วบล็อกการชนะได้สำเร็จ (${hypothesis.label}, มั่นใจ ${conf})`,
    };
  }

  if (result.winNow) {
    const learned = belief.observations > 0 && hypothesis.id !== "standard";
    return {
      ...result,
      reason: learned
        ? `ใช้กฎที่เรียนรู้แล้วปิดเกม: ${hypothesis.label} (มั่นใจ ${conf})`
        : `ปิดเกมตามสมมติฐานปัจจุบัน: ${hypothesis.label} (มั่นใจ ${conf})`,
    };
  }

  return {
    ...result,
    reason: `ค้นหาด้วย MCTS ตามสมมติฐาน “${hypothesis.label}” (มั่นใจ ${conf})`,
  };
}

export function oracleMove(
  board: Board,
  player: Player,
  rule: Rule,
  simulations: number,
): ThinkResult {
  return mctsMove(board, player, rule, simulations);
}
