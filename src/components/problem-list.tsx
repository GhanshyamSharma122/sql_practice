"use client";

import { Difficulty, Problem } from "@/types/problem";

const difficulties: Array<"All" | Difficulty> = ["All", "Easy", "Medium", "Hard"];

type ProblemListProps = {
  problems: Problem[];
  activeId: number | null;
  search: string;
  difficultyFilter: "All" | Difficulty;
  page: number;
  totalPages: number;
  totalCount: number;
  loading: boolean;
  solvedProblemIds: number[];
  onSearchChange: (value: string) => void;
  onDifficultyChange: (value: "All" | Difficulty) => void;
  onSelect: (id: number) => void;
  onPageChange: (page: number) => void;
};

export function ProblemList({
  problems,
  activeId,
  search,
  difficultyFilter,
  page,
  totalPages,
  totalCount,
  loading,
  solvedProblemIds,
  onSearchChange,
  onDifficultyChange,
  onSelect,
  onPageChange,
}: ProblemListProps) {
  const solvedIds = new Set(solvedProblemIds);

  return (
    <aside className="leetcode-panel flex h-[calc(100vh-7.5rem)] min-h-[620px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111418]">
      <div className="border-b border-white/10 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">Problem Set</h2>
          <span className="text-xs text-slate-400">
            {solvedProblemIds.length} solved / {totalCount} total
          </span>
        </div>
        <input
          className="w-full rounded-lg border border-white/10 bg-[#0b0f13] px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-amber-300"
          placeholder="Search title or topic"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {difficulties.map((level) => (
            <button
              key={level}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                difficultyFilter === level
                  ? "bg-amber-300 text-slate-900"
                  : "border border-white/15 text-slate-300 hover:border-white/30 hover:text-white"
              }`}
              onClick={() => onDifficultyChange(level)}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading ? (
          <p className="p-4 text-sm text-slate-400">Loading problems...</p>
        ) : problems.length === 0 ? (
          <p className="p-4 text-sm text-slate-400">No problems found.</p>
        ) : (
          <ul className="divide-y divide-white/5">
            {problems.map((problem) => (
              <li key={problem.id}>
                <button
                  className={`w-full px-4 py-3 text-left transition ${
                    activeId === problem.id
                      ? "bg-white/10"
                      : "hover:bg-white/5"
                  }`}
                  onClick={() => onSelect(problem.id)}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-slate-100">
                      {problem.id}. {problem.title}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      {solvedIds.has(problem.id) && (
                        <span
                          className="rounded border border-emerald-300/40 bg-emerald-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200"
                          title="Solved"
                        >
                          ✓
                        </span>
                      )}
                      <DifficultyBadge difficulty={problem.difficulty} />
                    </div>
                  </div>
                  <p className="truncate text-xs text-slate-400">{problem.topic}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-white/10 p-3 text-xs text-slate-300">
        <button
          className="rounded-md border border-white/15 px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-40"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
        >
          Previous
        </button>
        <span>
          Page {page} / {Math.max(totalPages, 1)}
        </span>
        <button
          className="rounded-md border border-white/15 px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-40"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
        >
          Next
        </button>
      </div>
    </aside>
  );
}

function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  const className =
    difficulty === "Easy"
      ? "text-emerald-300"
      : difficulty === "Medium"
      ? "text-amber-300"
      : "text-rose-300";
  return <span className={`text-xs font-semibold ${className}`}>{difficulty}</span>;
}
