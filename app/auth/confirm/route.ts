import { redirect } from "next/navigation";
import { configured, database } from "@/lib/supabase";
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token_hash");
  const code = url.searchParams.get("code");
  if (configured()) {
    const db = await database();
    if (token || code) {
      const result = token
        ? await db.auth.verifyOtp({ type: "email", token_hash: token })
        : await db.auth.exchangeCodeForSession(code!);
      if (!result.error) redirect("/workspace");
    }
  }
  redirect("/login?notice=link");
}
