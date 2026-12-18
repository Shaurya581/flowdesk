import {
  Ban,
  CircleCheck,
  CircleDashed,
  CircleX,
  Clock3,
} from "lucide-react";
import type { Draft, Status } from "@/lib/domain";
export const statusIcons = {
  Draft: CircleDashed,
  Submitted: Clock3,
  Approved: CircleCheck,
  Rejected: CircleX,
  Cancelled: Ban,
};
const priorityBars = { High: 3, Medium: 2, Low: 1 };
export function StatusBadge({ status }: { status: Status }) {
  const Icon = statusIcons[status];
  return (
    <span className={"badge " + status}>
      <Icon size={13} strokeWidth={2.2} aria-hidden />
      {status}
    </span>
  );
}
export function PriorityLabel({ priority }: { priority: Draft["priority"] }) {
  return (
    <span className={"priority-label " + priority}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
        {[0, 1, 2].map((bar) => (
          <rect
            key={bar}
            x={1 + bar * 4.5}
            y={8 - bar * 3}
            width="3"
            height={5 + bar * 3}
            rx="1"
            fill="currentColor"
            opacity={bar < priorityBars[priority] ? 1 : 0.3}
          />
        ))}
      </svg>
      {priority}
    </span>
  );
}
