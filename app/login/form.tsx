"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, MailCheck } from "lucide-react";
import { Notice } from "@/components/notice";
import { authenticate } from "./actions";
export function AuthForm({
  register,
  ready,
}: {
  register: boolean;
  ready: boolean;
}) {
  const [message, action, pending] = useActionState(authenticate, "");
  // Controlled so a failed attempt keeps them. The password is cleared.
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [visible, setVisible] = useState(false);
  // The server action returns text only. This is its one successful reply.
  if (register && message.startsWith("Check your inbox"))
    return (
      <div className="sent" role="status">
        <span className="state-icon">
          <MailCheck size={24} strokeWidth={1.6} aria-hidden />
        </span>
        <h2>Check your inbox</h2>
        <p className="muted">
          We sent a confirmation link to <strong>{email}</strong>. Open it to
          activate your account.
        </p>
        <Link className="btn secondary" href="/login">
          Back to sign in
        </Link>
      </div>
    );
  return (
    <form action={action} className="stack">
      <input
        type="hidden"
        name="mode"
        value={register ? "register" : "login"}
      />
      {register && (
        <label>
          Full name
          <input
            required
            name="name"
            autoComplete="name"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
      )}
      <label>
        Work email
        <input
          required
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <div className="field">
        <label htmlFor="password">Password</label>
        <div className="password">
          <input
            id="password"
            required
            type={visible ? "text" : "password"}
            name="password"
            minLength={register ? 8 : 1}
            aria-describedby={register ? "password-hint" : undefined}
            autoComplete={register ? "new-password" : "current-password"}
          />
          <button
            type="button"
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        {register && <small id="password-hint">At least 8 characters.</small>}
      </div>
      {!ready && (
        <Notice>
          Workspace connection pending. Your administrator can connect Supabase
          to enable sign-in.
        </Notice>
      )}
      {message && !pending && <Notice tone="error">{message}</Notice>}
      <button className="btn primary" disabled={pending || !ready}>
        {pending ? "Please wait…" : register ? "Create account" : "Sign in"}
        {!pending && <ArrowRight size={17} aria-hidden />}
      </button>
    </form>
  );
}
