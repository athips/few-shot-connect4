"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GameBoard } from "@/components/GameBoard";
import { chooseMove, oracleMove } from "@/lib/agents";
import {
  cloneBelief,
  confidence,
  createBelief,
  pct,
  rankedBeliefs,
  updateBelief,
} from "@/lib/belief";
import {
  applyMove,
  dropRow,
  emptyBoard,
  evaluateOutcome,
  legalMoves,
  playerLabel,
} from "@/lib/game";
import {
  baselineThought,
  explainObservation,
  openingThought,
} from "@/lib/narrate";
import { getRule, RULES } from "@/lib/rules";
import type {
  AgentKind,
  Belief,
  Board,
  CompareStats,
  GameOutcome,
  LogEntry,
  PlayMode,
  Player,
  RuleId,
} from "@/lib/types";

const AGENT_PLAYER: Player = 1;
const OTHER_PLAYER: Player = 2;
const INTERACTIVE_SIMS = 220;
const COMPARE_SIMS = 90;
const COMPARE_GAMES = 4;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function emptyStats(): CompareStats {
  return { wins: 0, losses: 0, draws: 0, games: 0 };
}

function toneClass(tone: LogEntry["tone"]) {
  if (tone === "learn") return "border-cyan-400/40 bg-cyan-400/10 text-cyan-50";
  if (tone === "act") return "border-emerald-400/40 bg-emerald-400/10 text-emerald-50";
  if (tone === "warn") return "border-amber-400/40 bg-amber-400/10 text-amber-50";
  if (tone === "base") return "border-rose-400/40 bg-rose-400/10 text-rose-50";
  return "border-white/10 bg-white/5 text-slate-100";
}

export function DemoApp() {
  const [ruleId, setRuleId] = useState<RuleId>("standard");
  const [agentKind, setAgentKind] = useState<AgentKind>("adaptive");
  const [mode, setMode] = useState<PlayMode>("human");
  const [board, setBoard] = useState<Board>(emptyBoard);
  const [current, setCurrent] = useState<Player>(AGENT_PLAYER);
  const [outcome, setOutcome] = useState<GameOutcome>({
    over: false,
    winner: null,
    draw: false,
    hits: [],
  });
  const [belief, setBelief] = useState<Belief>(createBelief);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [gameNo, setGameNo] = useState(1);
  const [turnNo, setTurnNo] = useState(0);
  const [lastMove, setLastMove] = useState<{ row: number; col: number } | null>(
    null,
  );
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const [thinking, setThinking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [compareRunning, setCompareRunning] = useState(false);
  const [compare, setCompare] = useState<{
    baseline: CompareStats;
    adaptive: CompareStats;
    note: string;
  } | null>(null);
  const [score, setScore] = useState({ agent: 0, other: 0, draw: 0 });

  const logRef = useRef<HTMLDivElement>(null);
  const runId = useRef(0);
  const rule = getRule(ruleId);
  const ranked = useMemo(() => rankedBeliefs(belief), [belief]);
  const humanTurn = mode === "human" && current === AGENT_PLAYER && !outcome.over;
  const learningAgent: Player = mode === "human" ? OTHER_PLAYER : AGENT_PLAYER;
  const boardLocked =
    thinking || compareRunning || paused || outcome.over || !humanTurn;

  function pushLog(text: string, tone: LogEntry["tone"], turn = turnNo, game = gameNo) {
    setLogs((prev) => [
      ...prev.slice(-40),
      {
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        turn,
        game,
        text,
        tone,
      },
    ]);
  }

  function resetBoard(nextGame: number, keepBelief: boolean) {
    setBoard(emptyBoard());
    setCurrent(AGENT_PLAYER);
    setOutcome({ over: false, winner: null, draw: false, hits: [] });
    setLastMove(null);
    setTurnNo(0);
    setGameNo(nextGame);
    setThinking(false);
    setPaused(false);
    if (!keepBelief) setBelief(createBelief());
  }

  function switchRule(next: RuleId) {
    runId.current += 1;
    setRuleId(next);
    setCompare(null);
    setScore({ agent: 0, other: 0, draw: 0 });
    setLogs([]);
    resetBoard(1, false);
    const selected = getRule(next);
    setLogs([
      {
        id: "rule-switch",
        turn: 0,
        game: 1,
        text: `สลับกฎเป็น “${selected.shortName}” — Agent ไม่ได้รับบอกกฎจริง และเริ่มจาก prior ของ Connect 4`,
        tone: "warn",
      },
    ]);
  }

  function applyAndLearn(
    prevBoard: Board,
    col: number,
    player: Player,
    currentBelief: Belief,
    observe: boolean,
  ) {
    const nextBoard = applyMove(prevBoard, col, player);
    const row = dropRow(prevBoard, col);
    const nextOutcome = evaluateOutcome(nextBoard, player, rule);
    let nextBelief = currentBelief;
    let observationText: string | null = null;

    if (observe) {
      nextBelief = updateBelief(currentBelief, {
        board: nextBoard,
        mover: player,
        over: nextOutcome.over,
        winner: nextOutcome.winner,
        draw: nextOutcome.draw,
      });
      observationText = explainObservation(
        currentBelief,
        nextBelief,
        {
          board: nextBoard,
          mover: player,
          over: nextOutcome.over,
          winner: nextOutcome.winner,
          draw: nextOutcome.draw,
        },
        learningAgent,
        rule,
      );
    }

    return { nextBoard, row, nextOutcome, nextBelief, observationText };
  }

  function finishGame(nextOutcome: GameOutcome) {
    if (nextOutcome.draw) {
      setScore((s) => ({ ...s, draw: s.draw + 1 }));
      pushLog("กระดานเต็ม — เสมอ", "info");
    } else if (nextOutcome.winner === AGENT_PLAYER) {
      setScore((s) => ({ ...s, agent: s.agent + 1 }));
      pushLog(
        mode === "human" ? "คุณชนะเกมนี้" : "Agent ชนะเกมนี้",
        "act",
      );
    } else {
      setScore((s) => ({ ...s, other: s.other + 1 }));
      pushLog(
        mode === "human" ? "AI ชนะเกมนี้" : "คู่แข่งที่รู้กฎจริงชนะเกมนี้",
        "warn",
      );
    }
  }

  function playHuman(col: number) {
    if (boardLocked || !legalMoves(board).includes(col)) return;
    const observe = agentKind === "adaptive";
    const result = applyAndLearn(board, col, AGENT_PLAYER, belief, observe);
    const nextTurn = turnNo + 1;
    setBoard(result.nextBoard);
    setLastMove({ row: result.row, col });
    setTurnNo(nextTurn);
    setBelief(result.nextBelief);
    setOutcome(result.nextOutcome);
    pushLog(
      `คุณวางคอลัมน์ ${col + 1}`,
      "info",
      nextTurn,
    );
    if (result.observationText) {
      pushLog(result.observationText, "learn", nextTurn);
    }
    if (result.nextOutcome.over) {
      finishGame(result.nextOutcome);
      return;
    }
    setCurrent(OTHER_PLAYER);
  }

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [logs]);

  useEffect(() => {
    if (compareRunning || paused || outcome.over) return;

    const aiToMove =
      mode === "aivsai" || (mode === "human" && current === OTHER_PLAYER);
    if (!aiToMove) return;

    const token = runId.current;
    const timer = window.setTimeout(() => {
      if (token !== runId.current) return;
      setThinking(true);

      window.setTimeout(() => {
        if (token !== runId.current) return;

        const acting = current;
        const isAgent =
          mode === "aivsai" ? acting === AGENT_PLAYER : acting === OTHER_PLAYER;
        const observe = agentKind === "adaptive";
        const think =
          mode === "aivsai" && acting === OTHER_PLAYER
            ? oracleMove(board, acting, rule, INTERACTIVE_SIMS)
            : chooseMove(
                isAgent ? agentKind : "adaptive",
                board,
                acting,
                belief,
                INTERACTIVE_SIMS,
              );

        const result = applyAndLearn(board, think.col, acting, belief, observe);
        const nextTurn = turnNo + 1;
        setBoard(result.nextBoard);
        setLastMove({ row: result.row, col: think.col });
        setTurnNo(nextTurn);
        setBelief(result.nextBelief);
        setOutcome(result.nextOutcome);

        if (agentKind === "baseline" && isAgent) {
          pushLog(`ตาที่ ${nextTurn}: ${baselineThought(nextTurn)}`, "base", nextTurn);
        } else if (isAgent && turnNo === 0) {
          pushLog(`ตาที่ ${nextTurn}: ${openingThought(belief)}`, "info", nextTurn);
        } else if (isAgent) {
          pushLog(`ตาที่ ${nextTurn}: ${think.reason}`, think.blocked ? "act" : "info", nextTurn);
        } else {
          pushLog(
            `คู่แข่งวางคอลัมน์ ${think.col + 1} (${mode === "aivsai" ? "รู้กฎจริง" : "AI"})`,
            "info",
            nextTurn,
          );
        }

        if (result.observationText) {
          pushLog(result.observationText, "learn", nextTurn);
        }

        if (result.nextOutcome.over) {
          finishGame(result.nextOutcome);
          setThinking(false);
          return;
        }

        setCurrent(acting === 1 ? 2 : 1);
        setThinking(false);
      }, 40);
    }, mode === "aivsai" ? 280 : 220);

    return () => window.clearTimeout(timer);
    // The timeout snapshots the current board/belief; runId cancels stale turns.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, current, outcome.over, mode, paused, compareRunning, agentKind, ruleId]);

  useEffect(() => {
    if (mode !== "aivsai" || !outcome.over || compareRunning || paused) return;
    const token = runId.current;
    const timer = window.setTimeout(() => {
      if (token !== runId.current) return;
      resetBoard(gameNo + 1, agentKind === "adaptive");
      pushLog(
        agentKind === "adaptive"
          ? `เริ่มเกมที่ ${gameNo + 1} โดยคงสมมติฐานที่เรียนมา`
          : `เริ่มเกมที่ ${gameNo + 1} — Baseline ยังใช้กฎเดิม`,
        agentKind === "adaptive" ? "learn" : "base",
        0,
        gameNo + 1,
      );
    }, 1400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outcome.over, mode, compareRunning, paused, gameNo, agentKind]);

  async function runCompare() {
    runId.current += 1;
    setCompareRunning(true);
    setPaused(true);
    setCompare(null);
    setMode("aivsai");
    setLogs([
      {
        id: "compare-start",
        turn: 0,
        game: 1,
        text: `เริ่มเทียบผลบนกฎ “${rule.shortName}” — Baseline ก่อน แล้วตามด้วย Adaptive`,
        tone: "warn",
      },
    ]);

    const playSeries = async (kind: AgentKind) => {
      const stats = emptyStats();
      let seriesBelief = createBelief();

      for (let game = 1; game <= COMPARE_GAMES; game += 1) {
        let live = emptyBoard();
        let player: Player = AGENT_PLAYER;
        let over: GameOutcome = {
          over: false,
          winner: null,
          draw: false,
          hits: [],
        };
        setAgentKind(kind);
        setBelief(cloneBelief(seriesBelief));
        setBoard(live);
        setGameNo(game);
        setTurnNo(0);
        setOutcome(over);
        setCurrent(player);
        pushLog(
          `${kind === "baseline" ? "Baseline" : "Adaptive"} · เกมที่ ${game}/${COMPARE_GAMES}`,
          kind === "baseline" ? "base" : "learn",
          0,
          game,
        );

        while (!over.over) {
          const think =
            player === AGENT_PLAYER
              ? chooseMove(kind, live, player, seriesBelief, COMPARE_SIMS)
              : oracleMove(live, player, rule, COMPARE_SIMS);
          const moved = applyMove(live, think.col, player);
          over = evaluateOutcome(moved, player, rule);
          if (kind === "adaptive") {
            seriesBelief = updateBelief(seriesBelief, {
              board: moved,
              mover: player,
              over: over.over,
              winner: over.winner,
              draw: over.draw,
            });
            setBelief(cloneBelief(seriesBelief));
          }
          live = moved;
          player = player === 1 ? 2 : 1;
          setBoard(live);
          setCurrent(player);
          setOutcome(over);
          await sleep(90);
        }

        stats.games += 1;
        if (over.draw) stats.draws += 1;
        else if (over.winner === AGENT_PLAYER) stats.wins += 1;
        else stats.losses += 1;
        await sleep(220);
      }
      return stats;
    };

    const baseline = await playSeries("baseline");
    const adaptive = await playSeries("adaptive");
    setCompare({
      baseline,
      adaptive,
      note:
        adaptive.losses < baseline.losses
          ? "Baseline แพ้บ่อยเพราะยังเล่นตามกฎเดิม ส่วน Adaptive ลดการแพ้ได้หลังอัปเดตสมมติฐาน"
          : "ลองสลับเป็นกฎ 2×2 หรือ Misère แล้วเทียบอีกครั้ง จะเห็นช่องว่างชัดกว่าโหมดปกติ",
    });
    setAgentKind("adaptive");
    setBelief(createBelief());
    resetBoard(1, false);
    setCompareRunning(false);
    setPaused(true);
  }

  const statusText = outcome.over
    ? outcome.draw
      ? "เสมอ"
      : `${playerLabel(outcome.winner as Player)} ชนะ`
    : thinking
      ? "AI กำลังค้นหาด้วย MCTS..."
      : humanTurn
        ? "ตาคุณ — คลิกคอลัมน์เพื่อวางหมาก"
        : mode === "aivsai"
          ? current === AGENT_PLAYER
            ? "ตาของ Agent"
            : "ตาของคู่แข่งที่รู้กฎจริง"
          : "ตาของ AI";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1440px] flex-col gap-3 px-3 py-3 lg:h-dvh lg:overflow-hidden lg:px-5">
      <header className="flex shrink-0 flex-col gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan-300">
            Board Game Variants · Few-shot Adaptation
          </p>
          <h1 className="mt-0.5 text-xl font-semibold text-white lg:text-2xl">
            ดูกฎเปลี่ยน แล้วดู AI คิดและปรับตัวแบบเรียลไทม์
          </h1>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1">
            กฎที่ซ่อนอยู่: {rule.shortName}
          </span>
          <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1">
            ความมั่นใจ: {pct(confidence(belief))}
          </span>
          <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1">
            เกม {gameNo} · ตา {turnNo}
          </span>
        </div>
      </header>

      <section className="shrink-0 rounded-2xl border border-white/10 bg-white/5 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">1. ตัวเลือกกฎเกม</h2>
          <p className="text-xs text-slate-400">Agent ไม่เห็นกฎจริง</p>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {RULES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => switchRule(item.id)}
              className={[
                "rounded-xl border px-3 py-2 text-left transition",
                ruleId === item.id
                  ? "border-cyan-300 bg-cyan-300/15 text-white"
                  : "border-white/10 bg-black/20 text-slate-200 hover:border-white/25",
              ].join(" ")}
            >
              <div className="text-sm font-medium">{item.name}</div>
              <div className="text-xs text-slate-400">{item.shortName}</div>
            </button>
          ))}
        </div>
      </section>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[220px_minmax(280px,1fr)_300px]">
        <aside className="order-2 flex min-h-0 flex-col gap-3 overflow-y-auto lg:order-1">
          <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <h2 className="text-sm font-semibold text-white">โหมดเล่น</h2>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  runId.current += 1;
                  setMode("human");
                  resetBoard(gameNo, true);
                }}
                className={`rounded-xl border px-3 py-2 text-sm ${mode === "human" ? "border-cyan-300 bg-cyan-300/15" : "border-white/10 bg-black/20"}`}
              >
                คุณ vs AI
              </button>
              <button
                type="button"
                onClick={() => {
                  runId.current += 1;
                  setMode("aivsai");
                  resetBoard(gameNo, true);
                }}
                className={`rounded-xl border px-3 py-2 text-sm ${mode === "aivsai" ? "border-cyan-300 bg-cyan-300/15" : "border-white/10 bg-black/20"}`}
              >
                AI vs AI
              </button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setPaused((value) => !value);
                }}
                className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm"
              >
                {paused ? "เล่นต่อ" : "หยุดชั่วคราว"}
              </button>
              <button
                type="button"
                onClick={() => {
                  runId.current += 1;
                  resetBoard(gameNo + (outcome.over ? 1 : 0), agentKind === "adaptive");
                }}
                className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm"
              >
                เกมใหม่
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <h2 className="text-sm font-semibold text-white">4. เทียบผล Before vs After</h2>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  runId.current += 1;
                  setAgentKind("baseline");
                  resetBoard(1, false);
                  setLogs([
                    {
                      id: "baseline-on",
                      turn: 0,
                      game: 1,
                      text: "สลับไปใช้ Baseline — ยึดกฎเรียง 4 ตัวแม้กฎจริงจะเปลี่ยน",
                      tone: "base",
                    },
                  ]);
                }}
                className={`rounded-xl border px-3 py-2 text-sm ${agentKind === "baseline" ? "border-rose-300 bg-rose-300/15" : "border-white/10 bg-black/20"}`}
              >
                Baseline
              </button>
              <button
                type="button"
                onClick={() => {
                  runId.current += 1;
                  setAgentKind("adaptive");
                  resetBoard(1, false);
                  setLogs([
                    {
                      id: "adaptive-on",
                      turn: 0,
                      game: 1,
                      text: "สลับไปใช้ Adaptive Agent — อัปเดตสมมติฐานจากตาที่เห็น",
                      tone: "learn",
                    },
                  ]);
                }}
                className={`rounded-xl border px-3 py-2 text-sm ${agentKind === "adaptive" ? "border-emerald-300 bg-emerald-300/15" : "border-white/10 bg-black/20"}`}
              >
                Adaptive
              </button>
            </div>
            <button
              type="button"
              disabled={compareRunning}
              onClick={() => {
                void runCompare();
              }}
              className="mt-2 w-full rounded-xl bg-cyan-300 px-3 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60"
            >
              {compareRunning ? "กำลังเทียบผล..." : "รันเทียบ Baseline vs Adaptive"}
            </button>
            {compare && (
              <div className="mt-2 space-y-2 text-xs">
                <div className="rounded-lg bg-rose-400/10 p-2 text-rose-50">
                  Baseline: ชนะ {compare.baseline.wins} / แพ้ {compare.baseline.losses} / เสมอ{" "}
                  {compare.baseline.draws}
                </div>
                <div className="rounded-lg bg-emerald-400/10 p-2 text-emerald-50">
                  Adaptive: ชนะ {compare.adaptive.wins} / แพ้ {compare.adaptive.losses} / เสมอ{" "}
                  {compare.adaptive.draws}
                </div>
                <p className="text-slate-300">{compare.note}</p>
              </div>
            )}
          </section>
        </aside>

        <main className="order-1 flex min-h-0 flex-col lg:order-2">
          <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white">2. กระดานเกมแบบเรียลไทม์</h2>
                <p className="text-xs text-slate-400">{statusText}</p>
              </div>
              <div className="flex gap-3 text-xs text-slate-300">
                <span>แดง {score.agent}</span>
                <span>เหลือง {score.other}</span>
                <span>เสมอ {score.draw}</span>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <div className="w-full max-w-[460px]">
                <GameBoard
                  board={board}
                  lastMove={lastMove}
                  winningCells={outcome.hits.flatMap((hit) => hit.cells)}
                  hoverCol={hoverCol}
                  current={current}
                  disabled={boardLocked}
                  onHover={setHoverCol}
                  onDrop={playHuman}
                />
              </div>
            </div>
            {outcome.over && mode === "human" && (
              <button
                type="button"
                onClick={() => resetBoard(gameNo + 1, agentKind === "adaptive")}
                className="mx-auto mt-2 block shrink-0 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-950"
              >
                เล่นเกมถัดไป โดยคงสิ่งที่ AI เรียนรู้
              </button>
            )}
          </section>
        </main>

        <aside className="order-3 flex min-h-0 flex-col gap-3">
          <section className="shrink-0 rounded-2xl border border-white/10 bg-white/5 p-3">
            <h2 className="text-sm font-semibold text-white">สมมติฐานกฎของ Adaptive Agent</h2>
            <div className="mt-2 space-y-1.5">
              {ranked.map((item) => (
                <div key={item.id}>
                  <div className="mb-0.5 flex justify-between text-xs">
                    <span>{item.label}</span>
                    <span>{pct(item.p)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-black/30">
                    <div
                      className="h-full rounded-full bg-cyan-300"
                      style={{ width: `${Math.max(item.p * 100, 2)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="flex min-h-[180px] flex-1 flex-col rounded-2xl border border-white/10 bg-white/5 p-3">
            <h2 className="text-sm font-semibold text-white">3. ความคิดของ AI</h2>
            <div ref={logRef} className="log-scroll mt-2 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
              {logs.length === 0 && (
                <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-slate-300">
                  เริ่มเกมได้เลย หรือสลับเป็นกฎ 2×2 แล้วดูว่า Agent จับกฎใหม่ได้เมื่อไร
                </div>
              )}
              {logs.map((entry) => (
                <article
                  key={entry.id}
                  className={`rounded-xl border px-3 py-2 text-sm leading-6 ${toneClass(entry.tone)}`}
                >
                  <div className="mb-1 text-[11px] uppercase tracking-wide opacity-70">
                    เกม {entry.game} · ตาที่ {entry.turn}
                  </div>
                  {entry.text}
                </article>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
