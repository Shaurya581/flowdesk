"use client";
import { useState, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  actions,
  validateStatusTransition,
  type Action,
  type Role,
  type RequestRecord,
} from "@/lib/domain";
import { Notice } from "./notice";
import { useToast } from "./toast";
const copy: Record<
  Action,
  {
    button: string;
    title: string;
    text: string;
    dismiss: string;
    busy: string;
    done: string;
    danger?: boolean;
  }
> = {
  submit: {
    button: "Submit request",
    title: "Submit for review?",
    text: "Reviewers will see this request. You won’t be able to edit it after submitting.",
    dismiss: "Not yet",
    busy: "Submitting…",
    done: "Request submitted for review",
  },
  cancel: {
    button: "Cancel request",
    title: "Cancel this request?",
    text: "This can’t be undone. The request stays in your history as Cancelled.",
    dismiss: "Keep request",
    busy: "Cancelling…",
    done: "Request cancelled",
    danger: true,
  },
  approve: {
    button: "Approve request",
    title: "Approve this request?",
    text: "The creator will see your decision and any comment. This is final.",
    dismiss: "Go back",
    busy: "Approving…",
    done: "Request approved",
  },
  reject: {
    button: "Reject request",
    title: "Reject this request?",
    text: "The creator will see your decision and any comment. This is final.",
    dismiss: "Go back",
    busy: "Rejecting…",
    done: "Request rejected",
    danger: true,
  },
};
export function Decisions({
  record,
  role,
  owner,
  children,
}: {
  record: RequestRecord;
  role: Role;
  owner: boolean;
  children?: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    router = useRouter(),
    toast = useToast();
  const [choice, setChoice] = useState<Action>("submit"),
    [comment, setComment] = useState(""),
    [stale, setStale] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [refreshing, refresh] = useTransition();
  const allowed = actions.filter((a) =>
    validateStatusTransition(role, owner, record.status, a),
  );
  const text = copy[choice];
  async function confirm() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/requests/" + record.id + "/" + choice, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(role === "Reviewer" ? { comment } : {}),
      });
      const result = await res.json();
      if (res.status === 404 || res.status === 409) {
        dialog.current?.close();
        if (role === "Reviewer")
          router.replace("/workspace?view=Submitted&notice=changed");
        else setStale(true);
        refresh(() => router.refresh());
        return;
      }
      if (!result.success) throw Error(result.error.message);
      dialog.current?.close();
      toast(text.done);
      refresh(() => router.refresh());
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "The request could not be updated.",
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }
  const button = (a: Action) => (
    <button
      key={a}
      className={"btn " + (copy[a].danger ? "danger-outline" : "primary")}
      disabled={refreshing}
      onClick={() => {
        setChoice(a);
        setComment("");
        setError("");
        dialog.current?.showModal();
      }}
    >
      {copy[a].button}
    </button>
  );
  return (
    <>
      {(allowed.length > 0 || children) && (
        <div className="actions">
          {allowed.filter((a) => copy[a].danger).map(button)}
          {children}
          {allowed.filter((a) => !copy[a].danger).map(button)}
        </div>
      )}
      {stale && (
        <Notice>The request changed. Its latest status is shown here.</Notice>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="decision-title"
        aria-describedby="decision-text"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <h2 id="decision-title">{text.title}</h2>
        <p className="dialog-subject">{record.title}</p>
        <p id="decision-text" className="muted">
          {text.text}
        </p>
        {role === "Reviewer" && (
          <label>
            <span className="label-row">
              Review comment (optional)
              <small>{comment.length}/2000</small>
            </span>
            <textarea
              maxLength={2000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </label>
        )}
        {error && <Notice tone="error">{error}</Notice>}
        <div className="dialog-actions">
          <button
            disabled={busy}
            className="btn secondary"
            onClick={() => dialog.current?.close()}
          >
            {text.dismiss}
          </button>
          <button
            key={choice}
            disabled={busy || !allowed.includes(choice)}
            className={"btn " + (text.danger ? "danger" : "primary")}
            onClick={confirm}
          >
            {busy ? text.busy : text.button}
          </button>
        </div>
      </dialog>
    </>
  );
}
