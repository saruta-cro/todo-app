import { connection } from "next/server";
import { checkSupabase } from "@/lib/supabase/health";

// つながっているかだけを返す。秘密の情報は返さない。
export async function GET() {
  // ビルドのときに先回りで実行させない。本物のリクエストが来てから確かめる
  await connection();

  const supabase = await checkSupabase();

  if (!supabase.ok) {
    return Response.json({ ok: false }, { status: 503 });
  }
  return Response.json({ ok: true, supabase: supabase.project });
}
