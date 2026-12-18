import Link from "next/link";
import {
  ArrowRight,
  CircleCheck,
  CircleX,
  FilePenLine,
  Files,
  Inbox,
  ListChecks,
  Plus,
} from "lucide-react";
import { LocalDate } from "@/components/local-date";
import { RequestTable } from "@/components/request-table";
import { State } from "@/components/state";
import type { RequestRecord } from "@/lib/domain";
import {
  views,
  waitingLabel,
  type View,
  type workspaceUser,
} from "@/lib/workspace";
type User = Awaited<ReturnType<typeof workspaceUser>>;
const labels: Partial<Record<View, string>> = {
  all: "Total requests",
  history: "Total reviewed",
};
const icons: Partial<Record<View, typeof Files>> = {
  all: Files,
  Draft: FilePenLine,
  Submitted: Inbox,
  Approved: CircleCheck,
  Rejected: CircleX,
  history: ListChecks,
};
export async function Overview({ user }: { user: User }) {
  const reviewer = user.role === "Reviewer";
  const cards: View[] = reviewer
    ? ["Submitted", "Approved", "Rejected", "history"]
    : ["all", "Draft", "Submitted", "Approved", "Rejected"];
  const count = async (view: View) => {
    let query = user.db
      .from("requests")
      .select("id", { count: "exact", head: true });
    if (view === "history")
      query = query.in("status", ["Approved", "Rejected"]);
    else if (view !== "all") query = query.eq("status", view);
    const result = await query;
    if (result.error) throw Error("Unable to load totals");
    return result.count ?? 0;
  };
  const list = async (
    status: string | null,
    by: string,
    ascending: boolean,
    limit: number,
  ) => {
    let query = user.db.from("requests").select("*");
    if (status) query = query.eq("status", status);
    const result = await query
      .order(by, { ascending })
      .order("id")
      .limit(limit);
    if (result.error) throw Error("Unable to load requests");
    return result.data as RequestRecord[];
  };
  const [counts, rows, focus] = await Promise.all([
    Promise.all(cards.map(count)),
    reviewer
      ? list("Submitted", "submitted_at", false, 6)
      : list(null, "updated_at", false, 6),
    reviewer
      ? list("Submitted", "submitted_at", true, 4)
      : list("Draft", "updated_at", false, 4),
  ]);
  const target: View = reviewer ? "Submitted" : "all";
  const total = counts[cards.indexOf(reviewer ? "history" : "all")];
  // A Reviewer's pending requests aren't part of their reviewed total.
  const share = (view: View, i: number) =>
    !total ||
    view === "all" ||
    view === "history" ||
    (reviewer && view === "Submitted")
      ? null
      : Math.round((counts[i] / total) * 100);
  return (
    <>
      <div className="stats">
        {cards.map((view, i) => {
          const Icon = icons[view]!,
            percent = share(view, i);
          return (
            <Link
              className={"stat tone-" + view}
              key={view}
              href={"/workspace?view=" + view}
            >
              <span className="stat-label">
                {labels[view] ?? views[view]}
                <Icon size={18} strokeWidth={1.8} aria-hidden />
              </span>
              <strong>{counts[i]}</strong>
              {percent !== null && (
                <span className="share">
                  <span className="meter" aria-hidden>
                    <span style={{ width: percent + "%" }} />
                  </span>
                  <small>{percent}% of total</small>
                </span>
              )}
            </Link>
          );
        })}
      </div>
      <div className="columns">
        <section className="panel">
          <div className="panel-head">
            <h2>{reviewer ? "Pending reviews" : "Recent requests"}</h2>
            {rows.length > 0 && (
              <Link className="text-link" href={"/workspace?view=" + target}>
                View all <ArrowRight size={15} aria-hidden />
              </Link>
            )}
          </div>
          {rows.length ? (
            <RequestTable
              rows={rows}
              role={user.role}
              view="overview"
              queue={reviewer}
              compact
            />
          ) : (
            <State
              icon={reviewer ? CircleCheck : Files}
              title={reviewer ? "The review queue is clear" : "No requests yet"}
              text={
                reviewer
                  ? "New requests appear here as soon as they’re submitted."
                  : "Create your first request and track it from draft to decision."
              }
            >
              {!reviewer && (
                <Link className="btn primary" href="/workspace/new">
                  <Plus size={17} aria-hidden />
                  Create request
                </Link>
              )}
            </State>
          )}
        </section>
        <section className="panel side-panel">
          <div className="panel-head">
            <h2>{reviewer ? "Waiting longest" : "Drafts to finish"}</h2>
          </div>
          {focus.length ? (
            <ul className="focus-list">
              {focus.map((row) => (
                <li key={row.id}>
                  <Link href={`/workspace/${row.id}?from=overview`}>
                    <strong>{row.title}</strong>
                    <small>
                      {reviewer ? (
                        `${row.creator_name} · ${waitingLabel(row.submitted_at)}`
                      ) : (
                        <>
                          Updated <LocalDate value={row.updated_at} />
                        </>
                      )}
                    </small>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="side-empty">
              {reviewer
                ? "Nothing is waiting for a decision."
                : "You have no unfinished drafts."}
            </p>
          )}
        </section>
      </div>
    </>
  );
}
