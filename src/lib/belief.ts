import { hasPattern, opponent } from "./game";
import { HYPOTHESES, PRIOR } from "./rules";
import type { Belief, Board, Hypothesis, Player, Rule } from "./types";

export function createBelief(): Belief {
  return { weights: { ...PRIOR }, observations: 0 };
}

export function cloneBelief(belief: Belief): Belief {
  return { weights: { ...belief.weights }, observations: belief.observations };
}

export function normalize(weights: Record<string, number>): Record<string, number> {
  const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
  const next: Record<string, number> = {};
  for (const [key, value] of Object.entries(weights)) {
    next[key] = total > 0 ? value / total : 0;
  }
  return next;
}

export function mapHypothesis(belief: Belief): Hypothesis {
  let best = HYPOTHESES[0];
  let bestWeight = -1;
  for (const hypothesis of HYPOTHESES) {
    const weight = belief.weights[hypothesis.id] ?? 0;
    if (weight > bestWeight) {
      best = hypothesis;
      bestWeight = weight;
    }
  }
  return best;
}

export function confidence(belief: Belief): number {
  return belief.weights[mapHypothesis(belief).id] ?? 0;
}

export function rankedBeliefs(belief: Belief): Array<Hypothesis & { p: number }> {
  return HYPOTHESES.map((hypothesis) => ({
    ...hypothesis,
    p: belief.weights[hypothesis.id] ?? 0,
  })).sort((a, b) => b.p - a.p);
}

function wouldTerminate(
  board: Board,
  mover: Player,
  hypothesis: Hypothesis,
): boolean {
  return hasPattern(board, mover, hypothesis.pattern);
}

export interface Observation {
  board: Board;
  mover: Player;
  over: boolean;
  winner: Player | 0 | null;
  draw: boolean;
}

export function updateBelief(belief: Belief, observation: Observation): Belief {
  const next = cloneBelief(belief);
  next.observations += 1;

  for (const hypothesis of HYPOTHESES) {
    const terminates = wouldTerminate(
      observation.board,
      observation.mover,
      hypothesis,
    );
    let likelihood = 1;

    if (observation.draw) {
      likelihood = terminates ? 0.02 : 1;
    } else if (observation.over) {
      if (!terminates) {
        likelihood = 0.02;
      } else {
        const predicted = hypothesis.misere
          ? opponent(observation.mover)
          : observation.mover;
        likelihood = predicted === observation.winner ? 1 : 0.02;
      }
    } else if (terminates) {
      likelihood = 0.02;
    }

    next.weights[hypothesis.id] =
      (next.weights[hypothesis.id] ?? 0) * likelihood;
  }

  next.weights = normalize(next.weights);
  return next;
}

export function beliefAgreesWithRule(belief: Belief, rule: Rule): boolean {
  const top = mapHypothesis(belief);
  return top.pattern === rule.pattern && top.misere === rule.misere;
}

export function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}
