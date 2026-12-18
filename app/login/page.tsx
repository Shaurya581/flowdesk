import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FilePenLine, Send, CircleCheck } from "lucide-react";
import { configured, session } from "@/lib/supabase";
import { Brand } from "@/components/brand";
import { Cover } from "@/components/cover";
import { Notice } from "@/components/notice";
import { AuthForm } from "./form";

type Props = { searchParams: Promise<{ mode?: string; notice?: string }> };
export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const register = (await searchParams).mode === "register";
  return { title: register ? "Create an account" : "Sign in" };
}
const steps = [
  { icon: FilePenLine, title: "Draft", text: "Describe what you need" },
  { icon: Send, title: "Submit", text: "Send it to the review queue" },
  { icon: CircleCheck, title: "Resolve", text: "Get a clear decision" },
];
export default async function Login({ searchParams }: Props) {
  if (await session()) redirect("/workspace");
  const params = await searchParams;
  const register = params.mode === "register";
  return (
    <main className="entry">
      <Cover>
        <Brand />
        <div className="cover-body">
          <h2>
            From request
            <br />
            to <em>resolution.</em>
          </h2>
          <ol className="cover-steps" aria-label="Request workflow">
            {steps.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <span>
                  <Icon size={18} strokeWidth={1.8} aria-hidden />
                </span>
                <div>
                  <strong>{title}</strong>
                  <small>{text}</small>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <small>Request management for Prewise Digital</small>
      </Cover>
      <section className="access">
        <div className="auth-panel">
          <h1>{register ? "Create an account" : "Welcome back"}</h1>
          <p className="muted">
            {register
              ? "Register as a Creator to submit your first request."
              : "Sign in to your FlowDesk workspace."}
          </p>
          {params.notice === "link" && (
            <Notice tone="error">
              This confirmation link is invalid or has expired.
            </Notice>
          )}
          <AuthForm
            key={String(register)}
            register={register}
            ready={configured()}
          />
          <p className="auth-switch">
            {register ? "Already have an account?" : "New to FlowDesk?"}{" "}
            <Link href={register ? "/login" : "/login?mode=register"}>
              {register ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
