"use client";

import { dropRow } from "@/lib/game";
import { COLS, ROWS, type Board, type Player } from "@/lib/types";

interface GameBoardProps {
  board: Board;
  lastMove: { row: number; col: number } | null;
  winningCells: Array<[number, number]>;
  hoverCol: number | null;
  current: Player;
  disabled: boolean;
  onHover: (col: number | null) => void;
  onDrop: (col: number) => void;
}

function isWinning(cells: Array<[number, number]>, row: number, col: number) {
  return cells.some(([r, c]) => r === row && c === col);
}

export function GameBoard({
  board,
  lastMove,
  winningCells,
  hoverCol,
  current,
  disabled,
  onHover,
  onDrop,
}: GameBoardProps) {
  return (
    <div className="rounded-2xl bg-[#1b4f9c] p-2 shadow-[0_20px_50px_rgba(0,0,0,0.35)] sm:p-3">
      <div className="mb-1.5 grid grid-cols-7 gap-1.5 px-1 sm:gap-2">
        {Array.from({ length: COLS }, (_, col) => (
          <button
            key={`drop-${col}`}
            type="button"
            disabled={disabled}
            onMouseEnter={() => onHover(col)}
            onMouseLeave={() => onHover(null)}
            onClick={() => onDrop(col)}
            className="h-6 rounded-md text-[10px] font-semibold tracking-wide text-blue-100/80 transition hover:bg-white/10 disabled:cursor-not-allowed"
          >
            {hoverCol === col && !disabled ? (current === 1 ? "▼" : "▼") : col + 1}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {Array.from({ length: ROWS }, (_, visualRow) => {
          const row = ROWS - 1 - visualRow;
          return Array.from({ length: COLS }, (_, col) => {
            const cell = board[row][col];
            const win = isWinning(winningCells, row, col);
            const last = lastMove?.row === row && lastMove?.col === col;
            const preview =
              hoverCol === col &&
              cell === 0 &&
              !disabled &&
              dropRow(board, col) === row;
            return (
              <button
                key={`${row}-${col}`}
                type="button"
                disabled={disabled}
                onMouseEnter={() => onHover(col)}
                onMouseLeave={() => onHover(null)}
                onClick={() => onDrop(col)}
                className="relative aspect-square rounded-full bg-[#0d2d63] shadow-inner disabled:cursor-not-allowed"
                aria-label={`แถว ${row + 1} คอลัมน์ ${col + 1}`}
              >
                <span
                  className={[
                    "absolute inset-[12%] rounded-full transition",
                    cell === 1
                      ? "bg-[#ef4444] shadow-[inset_0_-6px_0_rgba(0,0,0,0.18)]"
                      : cell === 2
                        ? "bg-[#facc15] shadow-[inset_0_-6px_0_rgba(0,0,0,0.18)]"
                        : preview
                          ? current === 1
                            ? "bg-[#ef4444]/35"
                            : "bg-[#facc15]/35"
                          : "bg-[#123a7a]",
                    win ? "ring-4 ring-white" : "",
                    last && !win ? "ring-2 ring-white/70" : "",
                  ].join(" ")}
                />
              </button>
            );
          });
        })}
      </div>
    </div>
  );
}
