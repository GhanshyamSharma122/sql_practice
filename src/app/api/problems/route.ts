import { NextResponse } from "next/server";
import problems from "@/data/problems.json";
import { getPool } from "@/lib/db";
import { Difficulty, Problem } from "@/types/problem";

type ProblemRow = {
  id: number;
  slug: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  topic: string;
  prompt: string;
  schema_lines: string[];
  order_matters: boolean;
};

type CountRow = {
  total: number;
};

const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 50;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pageParam = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const pageSizeParam = Number.parseInt(
    searchParams.get("pageSize") ?? String(DEFAULT_PAGE_SIZE),
    10
  );
  const difficulty = searchParams.get("difficulty") as Difficulty | null;
  const search = (searchParams.get("search") ?? "").trim();

  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
  const pageSize =
    Number.isFinite(pageSizeParam) && pageSizeParam > 0
      ? Math.min(pageSizeParam, MAX_PAGE_SIZE)
      : DEFAULT_PAGE_SIZE;

  const allowedDifficulties: Difficulty[] = ["Easy", "Medium", "Hard"];
  const normalizedDifficulty =
    difficulty && allowedDifficulties.includes(difficulty) ? difficulty : null;

  try {
    const pool = getPool();

    const where: string[] = [];
    const values: Array<string | number> = [];

    if (normalizedDifficulty) {
      values.push(normalizedDifficulty);
      where.push(`difficulty = $${values.length}`);
    }

    if (search) {
      values.push(`%${search.toLowerCase()}%`);
      where.push(`(LOWER(title) LIKE $${values.length} OR LOWER(topic) LIKE $${values.length})`);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    const countResult = await pool.query<CountRow>(
      `SELECT COUNT(*)::int AS total FROM practice_problems ${whereClause}`,
      values
    );

    const total = countResult.rows[0]?.total ?? 0;
    const totalPages = Math.max(Math.ceil(total / pageSize), 1);
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * pageSize;

    const paginatedValues = [...values, pageSize, offset];
    const result = await pool.query<ProblemRow>(
      `SELECT id, slug, title, difficulty, topic, prompt, schema_lines, order_matters
       FROM practice_problems
       ${whereClause}
       ORDER BY id
       LIMIT $${paginatedValues.length - 1} OFFSET $${paginatedValues.length}`,
      paginatedValues
    );

    const formatted = result.rows.map((row: ProblemRow) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      difficulty: row.difficulty,
      topic: row.topic,
      prompt: row.prompt,
      schema: row.schema_lines,
      orderMatters: row.order_matters,
    }));

    return NextResponse.json({
      problems: formatted,
      pagination: {
        page: safePage,
        pageSize,
        total,
        totalPages,
      },
    });
  } catch {
    // Fall back to static problems
  }

  const fallbackProblems = problems as Problem[];

  const filtered = fallbackProblems.filter((problem: Problem) => {
    const matchesDifficulty = normalizedDifficulty
      ? problem.difficulty === normalizedDifficulty
      : true;
    const matchesSearch = search
      ? problem.title.toLowerCase().includes(search.toLowerCase()) ||
        problem.topic.toLowerCase().includes(search.toLowerCase())
      : true;
    return matchesDifficulty && matchesSearch;
  });

  const total = filtered.length;
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const paged = filtered.slice(start, start + pageSize);

  return NextResponse.json({
    problems: paged,
    pagination: {
      page: safePage,
      pageSize,
      total,
      totalPages,
    },
  });
}
