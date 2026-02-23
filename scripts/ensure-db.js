const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const { generateProblemBank } = require("./problem-bank");

const CONTAINER_NAME = process.env.POSTGRES_CONTAINER || "my_postgres_container";
const POSTGRES_PASSWORD =
  process.env.POSTGRES_PASSWORD || "mysecretpassword";
const POSTGRES_USER = process.env.POSTGRES_USER || "postgres";
const POSTGRES_DB = process.env.POSTGRES_DB || "postgres";

function run(command) {
  return execSync(command, { stdio: "pipe" }).toString().trim();
}

function ensureDockerContainer() {
  const existing = run(
    `docker ps -a --filter "name=${CONTAINER_NAME}" --format "{{.Names}}"`
  );

  if (!existing) {
    run(
      `docker run --name ${CONTAINER_NAME} -e POSTGRES_PASSWORD=${POSTGRES_PASSWORD} -e POSTGRES_USER=${POSTGRES_USER} -e POSTGRES_DB=${POSTGRES_DB} -p 5432:5432 -d postgres`
    );
    return;
  }

  const running = run(
    `docker ps --filter "name=${CONTAINER_NAME}" --format "{{.Names}}"`
  );
  if (!running) {
    run(`docker start ${CONTAINER_NAME}`);
  }
}

function buildDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  return `postgres://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:5432/${POSTGRES_DB}`;
}

async function waitForPostgres(databaseUrl) {
  const maxRetries = 20;
  for (let i = 0; i < maxRetries; i += 1) {
    try {
      const client = new Client({ connectionString: databaseUrl });
      await client.connect();
      await client.end();
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw new Error("Postgres did not become ready in time.");
}

async function seed(databaseUrl) {
  const sqlPath = path.join(__dirname, "..", "db", "seed.sql");
  const sql = fs.readFileSync(sqlPath, "utf-8");
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  await client.query(sql);
  await client.query(
    "SELECT setval(pg_get_serial_sequence('practice_problems','id'), COALESCE((SELECT MAX(id) FROM practice_problems), 1), true)"
  );
  const problemBank = generateProblemBank();
  const upsertSql =
    "INSERT INTO practice_problems (slug, title, difficulty, topic, prompt, schema_lines, solution_sql, order_matters) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, difficulty = EXCLUDED.difficulty, topic = EXCLUDED.topic, prompt = EXCLUDED.prompt, schema_lines = EXCLUDED.schema_lines, solution_sql = EXCLUDED.solution_sql, order_matters = EXCLUDED.order_matters";
  for (const problem of problemBank) {
    await client.query(upsertSql, [
      problem.slug,
      problem.title,
      problem.difficulty,
      problem.topic,
      problem.prompt,
      problem.schema,
      problem.solutionSql,
      problem.orderMatters,
    ]);
  }
  await client.end();
}

async function main() {
  ensureDockerContainer();
  const databaseUrl = buildDatabaseUrl();
  await waitForPostgres(databaseUrl);
  await seed(databaseUrl);
  console.log("Database ready.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
