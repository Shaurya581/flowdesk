import { categories, priorities } from "./domain.ts";

export interface Filters {
  q: string;
  category: string;
  priority: string;
  sort: "newest" | "oldest";
}
type Params = Record<string, string | string[] | undefined>;
const first = (value: Params[string]) =>
  (Array.isArray(value) ? value[0] : value) ?? "";

// URL values are user input. Anything outside the known options is ignored.
export function parseFilters(params: Params): Filters {
  const category = first(params.category),
    priority = first(params.priority);
  return {
    q: first(params.q).replace(/\p{C}/gu, "").trim().slice(0, 120),
    category: categories.some((c) => c === category) ? category : "",
    priority: priorities.some((p) => p === priority) ? priority : "",
    sort: first(params.sort) === "oldest" ? "oldest" : "newest",
  };
}
export function isFiltered(filters: Filters) {
  return Boolean(filters.q || filters.category || filters.priority);
}
// Match % and _ literally instead of as wildcards.
export function titlePattern(q: string) {
  return "%" + q.replace(/[\\%_]/g, "\\$&") + "%";
}
export function listHref(view: string, filters?: Filters, page = 1) {
  const query = new URLSearchParams({ view });
  if (filters?.q) query.set("q", filters.q);
  if (filters?.category) query.set("category", filters.category);
  if (filters?.priority) query.set("priority", filters.priority);
  if (filters?.sort === "oldest") query.set("sort", "oldest");
  if (page > 1) query.set("page", String(page));
  return "/workspace?" + query;
}
