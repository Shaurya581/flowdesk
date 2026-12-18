import Link from "next/link";
import { FileQuestionMark } from "lucide-react";
import { State } from "@/components/state";
export default function NotFound() {
  return (
    <main className="standalone">
      <State
        page
        icon={FileQuestionMark}
        title="Page not found"
        text="This address doesn’t match anything in FlowDesk."
      >
        <Link className="btn primary" href="/workspace">
          Go to your workspace
        </Link>
      </State>
    </main>
  );
}
