type Row = Record<string, string | number | null>;

function normalizeRows(rows: Row[], orderMatters: boolean) {
  const normalized = rows.map((row) => {
    const keys = Object.keys(row).sort();
    const sortedRow: Row = {};
    keys.forEach((key) => {
      sortedRow[key] = row[key];
    });
    return JSON.stringify(sortedRow);
  });
  if (!orderMatters) {
    normalized.sort();
  }
  return normalized;
}

export function compareResults(
  actual: Row[],
  expected: Row[],
  orderMatters: boolean
) {
  if (actual.length !== expected.length) return false;
  const normalizedActual = normalizeRows(actual, orderMatters);
  const normalizedExpected = normalizeRows(expected, orderMatters);
  for (let i = 0; i < normalizedActual.length; i += 1) {
    if (normalizedActual[i] !== normalizedExpected[i]) return false;
  }
  return true;
}
