"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { configured, database } from "@/lib/supabase";

export async function authenticate(_: string, form: FormData) {
  if (!configured())
    return "Workspace connection is pending. Ask your administrator to configure Supabase.";
  const input = z
    .object({
      email: z.email(),
      password: z.string().min(1).max(256),
      mode: z.enum(["login", "register"]),
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return "Enter a valid email address and password.";
  const db = await database();
  const { email, password, mode } = input.data;
  if (mode === "register") {
    const name = z.string().trim().min(1).max(80).safeParse(form.get("name"));
    if (!name.success || password.length < 8)
      return "Enter your name and a password of at least 8 characters.";
    const result = await db.auth.signUp({
      email,
      password,
      options: { data: { display_name: name.data } },
    });
    if (result.error)
      return "Registration could not be completed. Check the details and try again.";
    if (!result.data.session)
      return "Check your inbox to confirm your email, then sign in.";
  } else {
    const result = await db.auth.signInWithPassword({ email, password });
    if (result.error)
      return "Sign-in failed. Check your credentials and email confirmation.";
  }
  redirect("/workspace");
}
export async function signOut() {
  const db = await database();
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error) throw new Error("Sign out failed. Try again.");
  redirect("/login");
}
