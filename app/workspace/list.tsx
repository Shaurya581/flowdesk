import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleCheck, Files, Plus, SearchX } from "lucide-react";
import { RequestTable } from "@/components/request-table";
import { State } from "@/components/state";
import { statuses, type RequestRecord } from "@/lib/domain";
import {
  isFiltered,
  listHref,
  titlePattern,
  type Filters,
} from "@/lib/filters";
import type { View, workspaceUser } from "@/lib/workspace";
const size = 25;
export async function RequestList({
  user,
  view,
  filters,
  page,
}: {
  user: Awaited<ReturnType<typeof workspaceUser>>;
  view: View;
  filters: Filters;
  page: number;
}) {
  const reviewer = user.role === "Reviewer",
    queue = reviewer && view === "Submitted";
  let query = user.db.from("requests").select("*", { count: "exact" });
  if (statuses.some((s) => s === view)) query = query.eq("status", view);
  if (view === "history") query = query.in("status", ["Approved", "Rejected"]);
  if (filters.q) query = query.ilike("title", titlePattern(filters.q));
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.priority) query = query.eq("priority", filters.priority);
  const result = await query
    .order(view === "Submitted" ? "submitted_at" : "updated_at", {
      ascending: filters.sort === "oldest",
    })
    .order("id")
    .range((page - 1) * size, page * size - 1);
  if (
    page > 1 &&
    (result.error?.code === "PGRST103" ||
      (!result.error && !result.data?.length))
  )
    redirect(listHref(view, filters));
  if (result.error) throw Error("Unable to load requests");
  const rows = result.data as RequestRecord[],
    total = result.count ?? 0;
  if (!rows.length)
    return (
      <section className="panel">
        {isFiltered(filters) ? (
          <State
            icon={SearchX}
            title="No matching requests"
            text="Try a different title, category or priority."
          >
            <Link className="btn secondary" href={"/workspace?view=" + view}>
              Clear filters
            </Link>
          </State>
        ) : (
          <State
            icon={queue ? CircleCheck : Files}
            title={queue ? "The review queue is clear" : "No requests here yet"}
            text={
              reviewer
                ? "Requests appear here as they move through review."
                : view === "all" || view === "Draft"
                  ? "Create a request to start tracking it here."
                  : "Requests with this status will appear here."
            }
          >
            {!reviewer && (view === "all" || view === "Draft") && (
              <Link className="btn primary" href="/workspace/new">
                <Plus size={17} aria-hidden />
                Create request
              </Link>
            )}
          </State>
        )}
      </section>
    );
  return (
    <section className="panel">
      <RequestTable rows={rows} role={user.role} view={view} queue={queue} />
      <div className="pager">
        <span>
          Showing {(page - 1) * size + 1}–{(page - 1) * size + rows.length} of{" "}
          {total}
        </span>
        {(page > 1 || page * size < total) && (
          <div>
            {page > 1 && (
              <Link
                className="btn secondary small"
                href={listHref(view, filters, page - 1)}
              >
                Previous
              </Link>
            )}
            {page * size < total && (
              <Link
                className="btn secondary small"
                href={listHref(view, filters, page + 1)}
              >
                Next
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
