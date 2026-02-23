"use client";

import { KeyboardEvent } from "react";
import { RunResponse } from "@/types/problem";
import { ResultTable } from "@/components/result-table";

type SqlWorkspaceProps = {
  sql: string;
  runLoading: boolean;
  runState: RunResponse | null;
  onSqlChange: (value: string) => void;
  onRun: () => void;
};

export function SqlWorkspace({
  sql,
  runLoading,
  runState,
  onSqlChange,
  onRun,
}: SqlWorkspaceProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      if (!runLoading) {
        onRun();
      }
    }
  };

  return (
    <section className="leetcode-panel flex h-full min-h-[620px] flex-col rounded-2xl border border-white/10 bg-[#111418]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-100">SQL Editor</h2>
        <button
          className="rounded-md bg-emerald-500 px-3 py-1.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
          onClick={onRun}
          disabled={runLoading}
        >
          {runLoading ? "Running..." : "Run"}
        </button>
      </div>

      <div className="border-b border-white/10 p-4">
        <textarea
          className="h-72 w-full resize-none rounded-lg border border-white/10 bg-[#0b0f13] p-3 text-sm text-slate-100 outline-none transition focus:border-amber-300"
          value={sql}
          onChange={(event) => onSqlChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Write your SQL here..."
        />
        <p className="mt-2 text-xs text-slate-500">
          Tip: use Ctrl+Enter (Windows/Linux) or Cmd+Enter (Mac) to run.
        </p>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {runState?.message && (
          <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200">
            {runState.message}
          </div>
        )}
        {runState?.actual && (
          <ResultTable
            title="Your Output"
            data={runState.actual}
            highlight={
              runState.match === true
                ? "border-emerald-400/70"
                : runState.match === false
                ? "border-rose-400/70"
                : "border-white/10"
            }
          />
        )}
        {runState?.expected && <ResultTable title="Expected Output" data={runState.expected} />}
      </div>
    </section>
  );
}
