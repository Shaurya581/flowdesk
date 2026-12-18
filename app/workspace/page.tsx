import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { FilterBar } from "@/components/filters";
import { Notice } from "@/components/notice";
import { OverviewSkeleton, TableSkeleton } from "@/components/skeletons";
import { parseFilters } from "@/lib/filters";
import {
  permittedViews,
  views,
  workspaceUser,
  type View,
} from "@/lib/workspace";
import { RequestList } from "./list";
import { Overview } from "./overview";
type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const descriptions: Record<View, string> = {
  overview: "",
  all: "Everything you’ve created, from draft to decision.",
  Draft: "Finish these and submit them when they’re ready.",
  Submitted: "",
  Approved: "Requests that were approved.",
  Rejected: "Requests that were declined, with any reviewer comments.",
  Cancelled: "Requests you withdrew before a decision.",
  history: "Every request you’ve approved or rejected.",
};
export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const { view } = await searchParams;
  return {
    title:
      typeof view === "string" && Object.hasOwn(views, view)
        ? views[view as View]
        : "Overview",
  };
}
export default async function Workspace({ searchParams }: Props) {
  const params = await searchParams,
    user = await workspaceUser();
  const view = (params.view || "overview") as View;
  if (!permittedViews(user.role).includes(view)) notFound();
  const page = Number(params.page || 1);
  if (!Number.isInteger(page) || page < 1 || page > 100000) notFound();
  const reviewer = user.role === "Reviewer",
    overview = view === "overview",
    filters = parseFilters(params);
  const description = overview
    ? reviewer
      ? `Welcome back, ${user.name}. Here’s what needs a decision.`
      : `Welcome back, ${user.name}. Here’s where your requests stand.`
    : view === "Submitted"
      ? reviewer
        ? "Submitted requests waiting for a decision."
        : "Requests waiting for a reviewer’s decision."
      : descriptions[view];
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>
            {overview
              ? reviewer
                ? "Review overview"
                : "Request overview"
              : views[view]}
          </h1>
          <p className="muted">{description}</p>
        </div>
        {!reviewer && (
          <Link className="btn primary" href="/workspace/new">
            <Plus size={17} aria-hidden />
            Create request
          </Link>
        )}
      </div>
      {params.notice === "changed" && (
        <Notice>This request has already left the review queue.</Notice>
      )}
      {overview ? (
        <Suspense
          key="overview"
          fallback={<OverviewSkeleton cards={reviewer ? 4 : 5} />}
        >
          <Overview user={user} />
        </Suspense>
      ) : (
        <>
          <FilterBar view={view} filters={filters} />
          {/* A new key shows the loading state whenever the list changes. */}
          <Suspense
            key={JSON.stringify([view, filters, page])}
            fallback={<TableSkeleton />}
          >
            <RequestList
              user={user}
              view={view}
              filters={filters}
              page={page}
            />
          </Suspense>
        </>
      )}
    </>
  );
}
