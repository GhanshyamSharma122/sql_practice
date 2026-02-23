import { NextResponse } from "next/server";
import problems from "@/data/problems.json";
import { compareResults } from "@/lib/compare";
import { getPool } from "@/lib/db";

function stripSql(sql: string) {
  return sql.replace(/--.*$/gm, "").trim();
}

function isSelectOnly(sql: string) {
  const cleaned = stripSql(sql).toLowerCase();
  if (!cleaned) return false;
  if (cleaned.includes(";")) {
    const statements = cleaned.split(";").filter((part) => part.trim().length);
    if (statements.length > 1) return false;
    return statements[0].trim().startsWith("select") ||
      statements[0].trim().startsWith("with") ||
      statements[0].trim().startsWith("values");
  }
  return (
    cleaned.startsWith("select") ||
    cleaned.startsWith("with") ||
    cleaned.startsWith("values")
  );
}

type ProblemRow = {
  id: number;
  solution_sql: string;
  order_matters: boolean;
};

export async function POST(request: Request) {
  const body = await request.json();
  const sql = typeof body.sql === "string" ? body.sql : "";
  const rawProblemId =
    typeof body.problemId === "number" ? body.problemId : Number(body.problemId);
  const problemId = Number.isNaN(rawProblemId) ? null : rawProblemId;

  if (!isSelectOnly(sql)) {
    return NextResponse.json(
      {
        ok: false,
        message: "Only SELECT queries are allowed in the practice editor.",
      },
      { status: 400 }
    );
  }

  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL statement_timeout = 5000");

    const actualResult = await client.query(sql);
    const actual = {
      columns: actualResult.fields.map((field: { name: string }) => field.name),
      rows: actualResult.rows,
    };

    let expected = null;
    let match = null;

    if (problemId) {
      let solutionSql: string | null = null;
      let orderMatters = false;

      try {
        const dbResult = await client.query<ProblemRow>(
          "SELECT solution_sql, order_matters FROM practice_problems WHERE id = $1",
          [problemId]
        );
        if (dbResult.rows[0]) {
          solutionSql = dbResult.rows[0].solution_sql;
          orderMatters = dbResult.rows[0].order_matters;
        }
      } catch {
        // ignore and fall back to static problems
      }

      if (!solutionSql) {
        const staticProblem = problems.find((problem: { id: number }) => problem.id === problemId);
        if (staticProblem) {
          solutionSql = staticProblem.solutionSql;
          orderMatters = staticProblem.orderMatters;
        }
      }

      if (solutionSql) {
        const expectedResult = await client.query(solutionSql);
        expected = {
          columns: expectedResult.fields.map((field: { name: string }) => field.name),
          rows: expectedResult.rows,
        };
        match = compareResults(actual.rows, expected.rows, orderMatters);
      }
    }

    await client.query("ROLLBACK");

    return NextResponse.json({
      ok: true,
      actual,
      expected,
      match,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    return NextResponse.json(
      {
        ok: false,
        message:
          error instanceof Error ? error.message : "Query failed to run.",
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
