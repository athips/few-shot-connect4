export const ROWS = 6;
export const COLS = 7;

export type Player = 1 | 2;
export type Cell = 0 | Player;
export type Board = Cell[][];

export type PatternKind = "line3" | "line4" | "square2";

export type RuleId = "standard" | "square" | "misere" | "square-misere";

export type AgentKind = "adaptive" | "baseline";

export type PlayMode = "human" | "aivsai";

export interface Rule {
  id: RuleId;
  name: string;
  shortName: string;
  description: string;
  pattern: PatternKind;
  misere: boolean;
}

export interface Hypothesis {
  id: RuleId | "line3";
  pattern: PatternKind;
  misere: boolean;
  label: string;
}

export interface Belief {
  weights: Record<string, number>;
  observations: number;
}

export interface PatternHit {
  player: Player;
  kind: PatternKind;
  cells: Array<[number, number]>;
}

export interface GameOutcome {
  over: boolean;
  winner: Player | 0 | null;
  draw: boolean;
  hits: PatternHit[];
}

export interface ThinkResult {
  col: number;
  simulations: number;
  assumedRule: string;
  reason: string;
  winNow: boolean;
  blocked: boolean;
}

export interface LogEntry {
  id: string;
  turn: number;
  game: number;
  text: string;
  tone: "info" | "learn" | "act" | "warn" | "base";
}

export interface CompareStats {
  wins: number;
  losses: number;
  draws: number;
  games: number;
}
