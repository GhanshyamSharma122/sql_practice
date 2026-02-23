import { QueryResult } from "@/types/problem";

type ResultTableProps = {
  title: string;
  data: QueryResult;
  highlight?: string;
};

export function ResultTable({ title, data, highlight }: ResultTableProps) {
  return (
    <div
      className={`rounded-xl border bg-black/25 p-4 text-xs text-slate-200 ${
        highlight ?? "border-white/10"
      }`}
    >
      <p className="mb-2 text-sm font-semibold text-white">{title}</p>
      <div className="max-h-60 overflow-auto">
        <table className="min-w-full text-left">
          <thead>
            <tr className="text-slate-400">
              {data.columns.map((col) => (
                <th key={col} className="whitespace-nowrap pb-2 pr-4">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row, idx) => (
              <tr key={idx} className="border-t border-white/10">
                {data.columns.map((col) => (
                  <td key={col} className="whitespace-nowrap py-2 pr-4 text-slate-200">
                    {row[col] === null ? "null" : String(row[col])}
                  </td>
                ))}
              </tr>
            ))}
            {data.rows.length === 0 && (
              <tr>
                <td className="py-3 text-slate-400" colSpan={Math.max(data.columns.length, 1)}>
                  No rows returned.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
