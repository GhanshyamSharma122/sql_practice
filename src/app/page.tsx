"use client";

import { useEffect, useMemo, useState } from "react";
import { ProblemList } from "@/components/problem-list";
import { ProblemStatement } from "@/components/problem-statement";
import { SqlWorkspace } from "@/components/sql-workspace";
import { Difficulty, Problem, ProblemsResponse, RunResponse } from "@/types/problem";

const PAGE_SIZE = 12;
const SOLVED_STORAGE_KEY = "sql_practice_solved_problem_ids_v1";

export default function Home() {
  const [problems, setProblems] = useState<Problem[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [sql, setSql] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState<
    Difficulty | "All"
  >("All");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loadingProblems, setLoadingProblems] = useState(false);
  const [runState, setRunState] = useState<RunResponse | null>(null);
  const [runLoading, setRunLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [desktopNavCollapsed, setDesktopNavCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [solvedProblemIds, setSolvedProblemIds] = useState<number[]>([]);

  const activeProblem = useMemo(
    () => problems.find((problem) => problem.id === activeId) ?? null,
    [activeId, problems]
  );

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    const loadProblems = async () => {
      setLoadingProblems(true);
      setStatus(null);
      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(PAGE_SIZE),
        });
        if (difficultyFilter !== "All") {
          params.set("difficulty", difficultyFilter);
        }
        if (search) {
          params.set("search", search);
        }

        const res = await fetch(`/api/problems?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as ProblemsResponse;
        setProblems(data.problems);
        setTotalPages(data.pagination.totalPages);
        setTotalCount(data.pagination.total);

        setActiveId((currentActiveId) => {
          if (data.problems.length === 0) {
            return null;
          }
          const activeStillVisible = data.problems.some(
            (problem) => problem.id === currentActiveId
          );
          return activeStillVisible ? currentActiveId : data.problems[0].id;
        });
      } catch {
        setProblems([]);
        setActiveId(null);
        setStatus("Failed to load problems.");
      } finally {
        setLoadingProblems(false);
      }
    };

    loadProblems();
    return () => controller.abort();
  }, [difficultyFilter, page, search]);

  useEffect(() => {
    if (!activeProblem) return;
    setSql(`-- ${activeProblem.title}\n`);
    setRunState(null);
  }, [activeProblem]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileNavOpen]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SOLVED_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const cleaned = Array.from(
        new Set(
          parsed
            .map((value) => Number(value))
            .filter((value) => Number.isInteger(value) && value > 0)
        )
      );
      setSolvedProblemIds(cleaned);
    } catch {
      // ignore malformed localStorage
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SOLVED_STORAGE_KEY,
        JSON.stringify(solvedProblemIds)
      );
    } catch {
      // ignore storage write failures
    }
  }, [solvedProblemIds]);

  const runQuery = async () => {
    if (!activeProblem) return;
    setRunLoading(true);
    setRunState(null);
    try {
      const res = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sql, problemId: activeProblem.id }),
      });
      const data = await res.json();
      setRunState(data);
      if (data?.ok && data?.match === true) {
        setSolvedProblemIds((current) =>
          current.includes(activeProblem.id)
            ? current
            : [...current, activeProblem.id]
        );
      }
    } catch {
      setRunState({ ok: false, message: "Failed to run query." });
    } finally {
      setRunLoading(false);
    }
  };

  return (
    <div className="min-h-screen px-4 py-6 text-white md:px-6">
      <header className="mx-auto mb-4 flex w-full max-w-[1500px] flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-slate-500">
              SQL Interview Trainer
            </p>
            <h1 className="text-2xl font-semibold text-slate-100 md:text-3xl">
              LeetCode-style SQL Practice
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              className="rounded-md border border-white/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10 xl:hidden"
              onClick={() => setMobileNavOpen(true)}
            >
              Problems
            </button>
            <button
              className="hidden rounded-md border border-white/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10 xl:inline-flex"
              onClick={() => setDesktopNavCollapsed((current) => !current)}
            >
              {desktopNavCollapsed ? "Show List" : "Hide List"}
            </button>
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/4 px-4 py-2 text-sm text-slate-300">
          {status ?? "Select a problem, write SQL, and compare against the answer."}
        </div>
      </header>

      <main
        className={`mx-auto grid w-full max-w-[1500px] grid-cols-1 gap-4 ${
          desktopNavCollapsed
            ? "xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
            : "xl:grid-cols-[350px_minmax(0,1fr)_minmax(0,1fr)]"
        }`}
      >
        {!desktopNavCollapsed && (
          <div className="hidden xl:block">
            <ProblemList
              problems={problems}
              activeId={activeId}
              search={searchInput}
              difficultyFilter={difficultyFilter}
              page={page}
              totalPages={totalPages}
              totalCount={totalCount}
              loading={loadingProblems}
              solvedProblemIds={solvedProblemIds}
              onSearchChange={setSearchInput}
              onDifficultyChange={(value) => {
                setDifficultyFilter(value);
                setPage(1);
              }}
              onSelect={setActiveId}
              onPageChange={(nextPage) => {
                const clampedPage = Math.min(Math.max(nextPage, 1), totalPages || 1);
                setPage(clampedPage);
              }}
            />
          </div>
        )}
        <div className="min-h-[620px]">
          <ProblemStatement problem={activeProblem} />
        </div>
        <SqlWorkspace
          sql={sql}
          runLoading={runLoading}
          runState={runState}
          onSqlChange={setSql}
          onRun={runQuery}
        />
      </main>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 xl:hidden">
          <button
            className="absolute inset-0 bg-black/60"
            aria-label="Close problem navigator"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="absolute left-0 top-0 h-full w-[min(90vw,360px)] p-3">
            <ProblemList
              problems={problems}
              activeId={activeId}
              search={searchInput}
              difficultyFilter={difficultyFilter}
              page={page}
              totalPages={totalPages}
              totalCount={totalCount}
              loading={loadingProblems}
              solvedProblemIds={solvedProblemIds}
              onSearchChange={setSearchInput}
              onDifficultyChange={(value) => {
                setDifficultyFilter(value);
                setPage(1);
              }}
              onSelect={(id) => {
                setActiveId(id);
                setMobileNavOpen(false);
              }}
              onPageChange={(nextPage) => {
                const clampedPage = Math.min(Math.max(nextPage, 1), totalPages || 1);
                setPage(clampedPage);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
