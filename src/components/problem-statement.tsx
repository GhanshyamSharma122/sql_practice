import { Problem } from "@/types/problem";

type ProblemStatementProps = {
  problem: Problem | null;
};

export function ProblemStatement({ problem }: ProblemStatementProps) {
  if (!problem) {
    return (
      <section className="leetcode-panel rounded-2xl border border-white/10 bg-[#111418] p-5">
        <p className="text-sm text-slate-400">Select a problem to begin.</p>
      </section>
    );
  }

  return (
    <section className="leetcode-panel h-full rounded-2xl border border-white/10 bg-[#111418] p-5">
      <div className="mb-4 border-b border-white/10 pb-4">
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <span className="rounded-md bg-white/6 px-2 py-1 text-xs text-slate-300">
            {problem.topic}
          </span>
          <span
            className={`text-xs font-semibold ${
              problem.difficulty === "Easy"
                ? "text-emerald-300"
                : problem.difficulty === "Medium"
                ? "text-amber-300"
                : "text-rose-300"
            }`}
          >
            {problem.difficulty}
          </span>
          <span className="text-xs text-slate-400">
            {problem.orderMatters ? "Order sensitive check" : "Order agnostic check"}
          </span>
        </div>
        <h1 className="text-xl font-semibold text-slate-50">
          {problem.id}. {problem.title}
        </h1>
      </div>

      <div className="space-y-5">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-slate-200">Description</h2>
          <p className="whitespace-pre-line text-sm leading-7 text-slate-300">
            {problem.prompt}
          </p>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold text-slate-200">Schema</h2>
          <ul className="space-y-2 text-sm text-slate-300">
            {problem.schema.map((line) => (
              <li key={line} className="rounded-md border border-white/10 bg-black/20 px-3 py-2">
                <code>{line}</code>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
