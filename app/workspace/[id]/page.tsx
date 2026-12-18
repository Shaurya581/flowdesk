import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, Check, Pencil } from "lucide-react";
import {
  permittedViews,
  shortId,
  views,
  workspaceUser,
  type View,
} from "@/lib/workspace";
import type { RequestRecord } from "@/lib/domain";
import { Editor } from "@/components/editor";
import { Decisions } from "@/components/decisions";
import { LocalDate } from "@/components/local-date";
import { PriorityLabel, StatusBadge, statusIcons } from "@/components/status";
type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string; from?: string }>;
};
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: "Request " + shortId((await params).id) };
}
function Progress({ row }: { row: RequestRecord }) {
  const ended = ["Approved", "Rejected", "Cancelled"].includes(row.status);
  const steps = [
    {
      label: "Created",
      note: <LocalDate value={row.created_at} />,
      done: true,
    },
    ...(row.submitted_at || !ended
      ? [
          {
            label: "Submitted",
            note: row.submitted_at ? (
              <LocalDate value={row.submitted_at} />
            ) : (
              "Not submitted yet"
            ),
            done: Boolean(row.submitted_at),
          },
        ]
      : []),
    ended
      ? {
          label: row.status,
          note: <LocalDate value={row.updated_at} />,
          done: true,
        }
      : {
          label: "Decision",
          note:
            row.status === "Submitted" ? "Waiting for a reviewer" : "Not yet",
          done: false,
        },
  ];
  const current = steps.findIndex((step) => !step.done);
  return (
    <ol className="progress">
      {steps.map((step, i) => (
        <li
          key={step.label}
          className={
            step.done
              ? "done " + (i === steps.length - 1 ? row.status : "")
              : i === current
                ? "current"
                : ""
          }
        >
          <span className="dot">
            {step.done && <Check size={12} strokeWidth={3} aria-hidden />}
          </span>
          <div>
            <strong>{step.label}</strong>
            <small>{step.note}</small>
          </div>
        </li>
      ))}
    </ol>
  );
}
export default async function Detail({ params, searchParams }: Props) {
  const user = await workspaceUser(),
    { id } = await params,
    search = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const { data, error } = await user.db
    .from("requests")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw Error("Unable to load request");
  if (!data) notFound();
  const row = data as RequestRecord;
  const editable =
    row.status === "Draft" &&
    user.role === "Creator" &&
    row.created_by === user.id;
  const editing = editable && search.edit === "1";
  const review = await user.db
    .from("reviews")
    .select("decision,comment,created_at")
    .eq("request_id", id)
    .maybeSingle();
  if (review.error) throw Error("Unable to load review");
  const from = permittedViews(user.role).find((view) => view === search.from);
  const back: View = from ?? row.status;
  const href = `/workspace/${id}` + (from ? "?from=" + from : "");
  const DecisionIcon = statusIcons[row.status];
  return (
    <>
      <Link className="back" href={editing ? href : "/workspace?view=" + back}>
        <ArrowLeft size={16} aria-hidden />
        {editing ? "Back to request" : views[back]}
      </Link>
      <div className="page-heading detail-heading">
        <div>
          <div className="heading-meta">
            <span className="mono">{shortId(id)}</span>
            <StatusBadge status={row.status} />
          </div>
          <h1>{editing ? "Edit draft" : row.title}</h1>
        </div>
        {!editing && (
          <Decisions
            role={user.role}
            owner={user.id === row.created_by}
            record={row}
          >
            {editable && (
              <Link
                className="btn secondary"
                href={href + (from ? "&" : "?") + "edit=1"}
              >
                <Pencil size={15} aria-hidden />
                Edit draft
              </Link>
            )}
          </Decisions>
        )}
      </div>
      <div className="columns">
        {editing ? (
          <Editor record={row} returnTo={href} />
        ) : (
          <div className="stack">
            {review.data && (
              <section className={"panel decision " + row.status}>
                <DecisionIcon size={22} aria-hidden />
                <div>
                  <h2>
                    {review.data.decision} on{" "}
                    <LocalDate value={review.data.created_at} />
                  </h2>
                  <p className="description">
                    {review.data.comment || "No comment was added."}
                  </p>
                </div>
              </section>
            )}
            <section className="panel">
              <div className="panel-head">
                <h2>Description</h2>
              </div>
              <p className="description panel-body">{row.description}</p>
            </section>
          </div>
        )}
        <div className="stack">
          <section className="panel side-panel">
            <div className="panel-head">
              <h2>Progress</h2>
            </div>
            <Progress row={row} />
          </section>
          <section className="panel side-panel">
            <div className="panel-head">
              <h2>Details</h2>
            </div>
            <dl className="facts">
              <div>
                <dt>Creator</dt>
                <dd>{row.creator_name}</dd>
              </div>
              <div>
                <dt>Category</dt>
                <dd>{row.category}</dd>
              </div>
              <div>
                <dt>Priority</dt>
                <dd>
                  <PriorityLabel priority={row.priority} />
                </dd>
              </div>
              <div>
                <dt>Last updated</dt>
                <dd>
                  <LocalDate value={row.updated_at} />
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}
