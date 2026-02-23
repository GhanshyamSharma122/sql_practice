export type Difficulty = "Easy" | "Medium" | "Hard";

export type Problem = {
  id: number;
  slug: string;
  title: string;
  difficulty: Difficulty;
  topic: string;
  prompt: string;
  schema: string[];
  orderMatters: boolean;
};

export type QueryResult = {
  columns: string[];
  rows: Record<string, string | number | null>[];
};

export type RunResponse = {
  ok: boolean;
  message?: string;
  actual?: QueryResult;
  expected?: QueryResult;
  match?: boolean;
};

export type ProblemsResponse = {
  problems: Problem[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};
