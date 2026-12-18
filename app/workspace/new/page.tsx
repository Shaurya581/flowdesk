import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { workspaceUser } from "@/lib/workspace";
import { Editor } from "@/components/editor";
export const metadata: Metadata = { title: "Create request" };
const steps = [
  ["Save a draft", "Only you can see it. Edit it as often as you like."],
  ["Submit for review", "Reviewers see it, and it can no longer be edited."],
  ["Get a decision", "It’s approved or rejected, sometimes with a comment."],
];
export default async function NewRequest() {
  if ((await workspaceUser()).role !== "Creator") redirect("/workspace");
  return (
    <>
      <Link className="back" href="/workspace?view=all">
        <ArrowLeft size={16} aria-hidden />
        My requests
      </Link>
      <div className="page-heading">
        <div>
          <h1>Create request</h1>
          <p className="muted">
            Saved as a draft first, so you can review it before submitting.
          </p>
        </div>
      </div>
      <div className="columns">
        <Editor returnTo="/workspace?view=all" />
        <section className="panel side-panel">
          <div className="panel-head">
            <h2>What happens next</h2>
          </div>
          <ol className="progress numbered">
            {steps.map(([title, text], i) => (
              <li key={title}>
                <span className="dot">{i + 1}</span>
                <div>
                  <strong>{title}</strong>
                  <small>{text}</small>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
