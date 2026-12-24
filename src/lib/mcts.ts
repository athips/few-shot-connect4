import {
  applyMove,
  cloneBoard,
  evaluateOutcome,
  legalMoves,
  losingMoves,
  opponent,
  winningMoves,
} from "./game";
import type { Board, Player, Rule, ThinkResult } from "./types";

interface Node {
  board: Board;
  player: Player;
  parent: Node | null;
  move: number | null;
  children: Node[];
  untried: number[];
  visits: number;
  wins: number;
}

const EXPLORATION = 1.35;

function makeNode(
  board: Board,
  player: Player,
  parent: Node | null,
  move: number | null,
): Node {
  return {
    board,
    player,
    parent,
    move,
    children: [],
    untried: legalMoves(board),
    visits: 0,
    wins: 0,
  };
}

function ucb(child: Node, parentVisits: number): number {
  if (child.visits === 0) return Number.POSITIVE_INFINITY;
  const exploit = child.wins / child.visits;
  const explore = EXPLORATION * Math.sqrt(Math.log(parentVisits) / child.visits);
  return exploit + explore;
}

function select(node: Node): Node {
  let current = node;
  while (current.untried.length === 0 && current.children.length > 0) {
    current = current.children.reduce((best, child) =>
      ucb(child, current.visits) > ucb(best, current.visits) ? child : best,
    );
  }
  return current;
}

function expand(node: Node, rule: Rule): Node {
  if (node.untried.length === 0) return node;
  const index = Math.floor(Math.random() * node.untried.length);
  const move = node.untried.splice(index, 1)[0];
  const mover = node.player;
  const board = applyMove(node.board, move, mover);
  const child = makeNode(board, opponent(mover), node, move);
  const outcome = evaluateOutcome(board, mover, rule);
  if (outcome.over) child.untried = [];
  node.children.push(child);
  return child;
}

function playout(board: Board, player: Player, rule: Rule): Player | 0 {
  let currentBoard = cloneBoard(board);
  let currentPlayer = player;
  for (let step = 0; step < 42; step += 1) {
    const moves = legalMoves(currentBoard);
    if (moves.length === 0) return 0;
    const wins = winningMoves(currentBoard, currentPlayer, rule);
    const move =
      wins.length > 0
        ? wins[Math.floor(Math.random() * wins.length)]
        : moves[Math.floor(Math.random() * moves.length)];
    currentBoard = applyMove(currentBoard, move, currentPlayer);
    const outcome = evaluateOutcome(currentBoard, currentPlayer, rule);
    if (outcome.over) return outcome.winner ?? 0;
    currentPlayer = opponent(currentPlayer);
  }
  return 0;
}

function backprop(node: Node | null, winner: Player | 0, rootPlayer: Player): void {
  let current = node;
  while (current) {
    current.visits += 1;
    const justMoved = current.parent?.player;
    if (winner === 0) current.wins += 0.5;
    else if (justMoved === winner) current.wins += 1;
    else if (!current.parent && winner === rootPlayer) current.wins += 1;
    current = current.parent;
  }
}

function pickBest(root: Node): Node {
  return root.children.reduce((best, child) =>
    child.visits > best.visits ? child : best,
  );
}

export function mctsMove(
  board: Board,
  player: Player,
  rule: Rule,
  simulations: number,
): ThinkResult {
  const wins = winningMoves(board, player, rule);
  if (wins.length > 0) {
    return {
      col: wins[0],
      simulations: 0,
      assumedRule: rule.shortName,
      reason: rule.misere
        ? "บังคับให้จบเกมในทางที่คู่แข่งเป็นฝ่ายแพ้"
        : "พบตาที่ปิดเกมได้ทันทีตามสมมติฐานกฎปัจจุบัน",
      winNow: true,
      blocked: false,
    };
  }

  const selfLosses = new Set(losingMoves(board, player, rule));
  const safeMoves = legalMoves(board).filter((col) => !selfLosses.has(col));
  const oppWins = winningMoves(board, opponent(player), rule);
  if (!rule.misere && oppWins.length > 0) {
    const block = oppWins.find((col) => safeMoves.includes(col)) ?? oppWins[0];
    return {
      col: block,
      simulations: 0,
      assumedRule: rule.shortName,
      reason: "บล็อกตาที่คู่แข่งจะปิดเกมตามสมมติฐานกฎปัจจุบัน",
      winNow: false,
      blocked: true,
    };
  }

  const searchMoves = safeMoves.length > 0 ? safeMoves : legalMoves(board);
  if (searchMoves.length === 1) {
    return {
      col: searchMoves[0],
      simulations: 0,
      assumedRule: rule.shortName,
      reason: "เหลือช่องที่ปลอดภัยช่องเดียว",
      winNow: false,
      blocked: false,
    };
  }

  const root = makeNode(cloneBoard(board), player, null, null);
  root.untried = [...searchMoves];

  for (let i = 0; i < simulations; i += 1) {
    let node = select(root);
    const outcomeHere = node.parent
      ? evaluateOutcome(node.board, node.parent.player, rule)
      : { over: false, winner: null, draw: false, hits: [] };

    if (!outcomeHere.over) {
      node = expand(node, rule);
      const mover = node.parent?.player ?? player;
      const expandedOutcome = evaluateOutcome(node.board, mover, rule);
      const winner = expandedOutcome.over
        ? (expandedOutcome.winner ?? 0)
        : playout(node.board, node.player, rule);
      backprop(node, winner, player);
    } else {
      backprop(node, outcomeHere.winner ?? 0, player);
    }
  }

  if (root.children.length === 0) {
    return {
      col: searchMoves[0],
      simulations,
      assumedRule: rule.shortName,
      reason: "เลือกตาแรกที่เดินได้",
      winNow: false,
      blocked: false,
    };
  }

  const best = pickBest(root);
  return {
    col: best.move ?? searchMoves[0],
    simulations,
    assumedRule: rule.shortName,
    reason: `MCTS ${simulations} รอบ ภายใต้สมมติฐาน “${rule.shortName}”`,
    winNow: false,
    blocked: false,
  };
}
