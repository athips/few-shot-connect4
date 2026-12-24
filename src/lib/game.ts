import type {
  Board,
  Cell,
  GameOutcome,
  PatternHit,
  PatternKind,
  Player,
  Rule,
} from "./types";
import { COLS, ROWS } from "./types";

const DIRS: Array<[number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export function emptyBoard(): Board {
  return Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(0));
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => row.slice() as Cell[]);
}

export function opponent(player: Player): Player {
  return player === 1 ? 2 : 1;
}

export function legalMoves(board: Board): number[] {
  const moves: number[] = [];
  for (let col = 0; col < COLS; col += 1) {
    if (board[ROWS - 1][col] === 0) moves.push(col);
  }
  return moves;
}

export function dropRow(board: Board, col: number): number {
  for (let row = 0; row < ROWS; row += 1) {
    if (board[row][col] === 0) return row;
  }
  return -1;
}

export function applyMove(board: Board, col: number, player: Player): Board {
  const next = cloneBoard(board);
  const row = dropRow(next, col);
  if (row < 0) throw new Error(`Column ${col} is full`);
  next[row][col] = player;
  return next;
}

export function isFull(board: Board): boolean {
  return legalMoves(board).length === 0;
}

function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < ROWS && col >= 0 && col < COLS;
}

function lineHits(
  board: Board,
  player: Player,
  length: number,
  kind: PatternKind,
): PatternHit[] {
  const hits: PatternHit[] = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (board[row][col] !== player) continue;
      for (const [dr, dc] of DIRS) {
        const cells: Array<[number, number]> = [];
        let ok = true;
        for (let i = 0; i < length; i += 1) {
          const r = row + dr * i;
          const c = col + dc * i;
          if (!inBounds(r, c) || board[r][c] !== player) {
            ok = false;
            break;
          }
          cells.push([r, c]);
        }
        if (ok) hits.push({ player, kind, cells });
      }
    }
  }
  return hits;
}

function squareHits(board: Board, player: Player): PatternHit[] {
  const hits: PatternHit[] = [];
  for (let row = 0; row < ROWS - 1; row += 1) {
    for (let col = 0; col < COLS - 1; col += 1) {
      if (
        board[row][col] === player &&
        board[row][col + 1] === player &&
        board[row + 1][col] === player &&
        board[row + 1][col + 1] === player
      ) {
        hits.push({
          player,
          kind: "square2",
          cells: [
            [row, col],
            [row, col + 1],
            [row + 1, col],
            [row + 1, col + 1],
          ],
        });
      }
    }
  }
  return hits;
}

export function findPatterns(
  board: Board,
  player: Player,
  kind: PatternKind,
): PatternHit[] {
  if (kind === "square2") return squareHits(board, player);
  if (kind === "line3") return lineHits(board, player, 3, "line3");
  return lineHits(board, player, 4, "line4");
}

export function hasPattern(
  board: Board,
  player: Player,
  kind: PatternKind,
): boolean {
  return findPatterns(board, player, kind).length > 0;
}

export function evaluateOutcome(
  board: Board,
  mover: Player,
  rule: Rule,
): GameOutcome {
  const hits = findPatterns(board, mover, rule.pattern);
  if (hits.length > 0) {
    const winner = rule.misere ? opponent(mover) : mover;
    return { over: true, winner, draw: false, hits };
  }
  if (isFull(board)) {
    return { over: true, winner: 0, draw: true, hits: [] };
  }
  return { over: false, winner: null, draw: false, hits: [] };
}

export function winningMoves(
  board: Board,
  player: Player,
  rule: Rule,
): number[] {
  const wins: number[] = [];
  for (const col of legalMoves(board)) {
    const next = applyMove(board, col, player);
    const outcome = evaluateOutcome(next, player, rule);
    if (outcome.over && outcome.winner === player) wins.push(col);
  }
  return wins;
}

export function losingMoves(
  board: Board,
  player: Player,
  rule: Rule,
): number[] {
  const losses: number[] = [];
  for (const col of legalMoves(board)) {
    const next = applyMove(board, col, player);
    const outcome = evaluateOutcome(next, player, rule);
    if (outcome.over && outcome.winner === opponent(player)) losses.push(col);
  }
  return losses;
}

export function patternLabel(kind: PatternKind): string {
  if (kind === "square2") return "สี่เหลี่ยม 2×2";
  if (kind === "line3") return "เรียง 3 ตัว";
  return "เรียง 4 ตัว";
}

export function playerLabel(player: Player): string {
  return player === 1 ? "แดง" : "เหลือง";
}
