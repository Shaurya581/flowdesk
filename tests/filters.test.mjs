import assert from "node:assert/strict";
import test from "node:test";
import { listHref, parseFilters, titlePattern } from "../lib/filters.ts";

test("list filters accept known options and ignore everything else", () => {
  assert.deepEqual(
    parseFilters({
      q: "  laptop\u0000 ",
      category: "Software",
      priority: "High",
      sort: "oldest",
    }),
    { q: "laptop", category: "Software", priority: "High", sort: "oldest" },
  );
  assert.deepEqual(
    parseFilters({
      q: ["a", "b"],
      category: "Hacked",
      priority: "",
      sort: "x",
    }),
    { q: "a", category: "", priority: "", sort: "newest" },
  );
  assert.equal(parseFilters({ q: "x".repeat(500) }).q.length, 120);
});
test("title search treats wildcards literally and links keep filters", () => {
  assert.equal(titlePattern("50%_\\"), "%50\\%\\_\\\\%");
  const filters = parseFilters({ q: "a&b", priority: "Low" });
  assert.equal(
    listHref("Draft", filters, 2),
    "/workspace?view=Draft&q=a%26b&priority=Low&page=2",
  );
});
