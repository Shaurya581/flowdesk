import { z } from "zod";

export const categories = [
  "IT Equipment",
  "Software",
  "Finance",
  "Operations",
  "Other",
] as const;
export const priorities = ["Low", "Medium", "High"] as const;
export const statuses = [
  "Draft",
  "Submitted",
  "Approved",
  "Rejected",
  "Cancelled",
] as const;
export const actions = ["submit", "cancel", "approve", "reject"] as const;
export type Role = "Creator" | "Reviewer";
export type Status = (typeof statuses)[number];
export type Action = (typeof actions)[number];
export const draftSchema = z.strictObject({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(2000),
  category: z.enum(categories),
  priority: z.enum(priorities),
});
export type Draft = z.infer<typeof draftSchema>;
export interface RequestRecord extends Draft {
  id: string;
  created_by: string;
  creator_name: string;
  status: Status;
  created_at: string;
  updated_at: string;
  submitted_at: string | null;
}
export function validateStatusTransition(
  role: Role,
  owner: boolean,
  status: Status,
  action: Action,
) {
  if (role === "Reviewer")
    return (
      status === "Submitted" && (action === "approve" || action === "reject")
    );
  if (!owner) return false;
  if (action === "submit") return status === "Draft";
  return action === "cancel" && (status === "Draft" || status === "Submitted");
}
