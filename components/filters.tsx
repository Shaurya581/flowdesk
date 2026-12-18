"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { categories, priorities } from "@/lib/domain";
import { isFiltered, listHref, type Filters } from "@/lib/filters";
export function FilterBar({
  view,
  filters,
}: {
  view: string;
  filters: Filters;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [draft, setDraft] = useState(filters);
  // Follow the URL when it changes through Back, Forward or Clear.
  const applied = JSON.stringify(filters);
  const [seen, setSeen] = useState(applied);
  if (seen !== applied) {
    setSeen(applied);
    setDraft(filters);
  }
  function apply(next: Filters) {
    setDraft(next);
    start(() => router.push(listHref(view, next)));
  }
  return (
    <form
      className="filters"
      role="search"
      action="/workspace"
      onSubmit={(e) => {
        e.preventDefault();
        apply(draft);
      }}
    >
      <input type="hidden" name="view" value={view} />
      <div className="search">
        <Search size={17} aria-hidden />
        <input
          type="search"
          name="q"
          aria-label="Search by title"
          placeholder="Search by title"
          maxLength={120}
          value={draft.q}
          onChange={(e) => setDraft({ ...draft, q: e.target.value })}
        />
      </div>
      <select
        name="category"
        aria-label="Category"
        value={draft.category}
        onChange={(e) => apply({ ...draft, category: e.target.value })}
      >
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <select
        name="priority"
        aria-label="Priority"
        value={draft.priority}
        onChange={(e) => apply({ ...draft, priority: e.target.value })}
      >
        <option value="">All priorities</option>
        {priorities.map((p) => (
          <option key={p}>{p}</option>
        ))}
      </select>
      <select
        name="sort"
        aria-label="Sort order"
        value={draft.sort}
        onChange={(e) =>
          apply({ ...draft, sort: e.target.value as Filters["sort"] })
        }
      >
        <option value="newest">Newest first</option>
        <option value="oldest">Oldest first</option>
      </select>
      {isFiltered(filters) && (
        <button
          type="button"
          className="btn quiet"
          onClick={() =>
            apply({ q: "", category: "", priority: "", sort: filters.sort })
          }
        >
          <X size={16} aria-hidden />
          Clear
        </button>
      )}
      <span aria-hidden className={"spinner" + (pending ? " on" : "")} />
    </form>
  );
}
