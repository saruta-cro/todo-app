import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "./env";

// Server Component・Server Action・Route Handler 用の入口。
// 本人のセッション（cookie）で動くので、DB にかけた「自分のデータだけ」の決まりが効く。
// リクエストごとに作る（使い回さない）。
export async function createClient() {
  const { url, publishableKey } = getSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Component からは cookie を書けない。ここでは無視する。
          // セッションの更新は、ログインを作るチケット（#4）で受け持つ所を決める。
        }
      },
    },
  });
}
