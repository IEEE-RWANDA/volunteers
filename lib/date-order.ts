export type DateOrder = "newest" | "oldest";

export function orderByDate<T>(rows: readonly T[], date: (row: T) => string | undefined, order: DateOrder = "newest"): T[] {
  const time = (row: T) => {
    const value = date(row);
    if (!value) return null;
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  };
  return [...rows].sort((a, b) => {
    const left = time(a), right = time(b);
    if (left === null) return right === null ? 0 : 1;
    if (right === null) return -1;
    return (left - right) * (order === "oldest" ? 1 : -1);
  });
}
