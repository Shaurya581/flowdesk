import Link from "next/link";
import { FileQuestionMark } from "lucide-react";
import { State } from "@/components/state";
export default function WorkspaceNotFound() {
  return (
    <State
      page
      icon={FileQuestionMark}
      title="This page isn’t available"
      text="The request may have moved on, or you may not have access to it."
    >
      <Link className="btn primary" href="/workspace">
        Back to overview
      </Link>
    </State>
  );
}
