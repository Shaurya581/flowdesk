import Link from "next/link";
import { shortId, waitingLabel, type View } from "@/lib/workspace";
import type { RequestRecord, Role } from "@/lib/domain";
import { LocalDate } from "./local-date";
import { PriorityLabel, StatusBadge } from "./status";
export function RequestTable({
  rows,
  role,
  view,
  queue = false,
  compact = false,
}: {
  rows: RequestRecord[];
  role: Role;
  view: View;
  queue?: boolean;
  compact?: boolean;
}) {
  const reviewer = role === "Reviewer";
  return (
    <div className={"table-wrap" + (compact ? " compact" : "")}>
      <table>
        <thead>
          <tr>
            <th className="c-id">ID</th>
            <th className="c-title">Request</th>
            {reviewer && <th className="c-creator">Creator</th>}
            <th className="c-category">Category</th>
            <th>Priority</th>
            {!queue && <th>Status</th>}
            <th className="c-date">{reviewer ? "Submitted" : "Created"}</th>
            <th>{queue ? "Waiting" : reviewer ? "Decided" : "Updated"}</th>
            <th>
              <span className="sr-only">Action</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const draft = !reviewer && row.status === "Draft";
            const href = `/workspace/${row.id}?from=${view}`;
            const action = draft ? "Edit" : queue ? "Review" : "View";
            return (
              <tr key={row.id}>
                <td className="c-id">{shortId(row.id)}</td>
                <td className="c-title">
                  <Link href={href} className="row-title">
                    {row.title}
                  </Link>
                </td>
                {reviewer && <td className="c-creator">{row.creator_name}</td>}
                <td className="c-category">{row.category}</td>
                <td className="c-priority">
                  <PriorityLabel priority={row.priority} />
                </td>
                {!queue && (
                  <td className="c-status">
                    <StatusBadge status={row.status} />
                  </td>
                )}
                <td className="c-date">
                  <LocalDate
                    value={reviewer ? row.submitted_at : row.created_at}
                  />
                </td>
                <td className="c-updated">
                  {queue ? (
                    waitingLabel(row.submitted_at)
                  ) : (
                    <LocalDate value={row.updated_at} />
                  )}
                </td>
                <td className="c-action">
                  <Link
                    className={"btn small " + (queue ? "soft" : "secondary")}
                    aria-label={action + " " + row.title}
                    href={draft ? href + "&edit=1" : href}
                  >
                    {action}
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
