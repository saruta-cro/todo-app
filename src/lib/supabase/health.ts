import "server-only";
import { getSupabaseEnv } from "./env";

export type SupabaseHealth =
  | { ok: true; project: string }
  | { ok: false };

// Supabase に実際に届くかを確かめる。認証サービスの health を1回たたく。
// テーブルがまだなくても確かめられる。
export async function checkSupabase(): Promise<SupabaseHealth> {
  try {
    const { url, publishableKey } = getSupabaseEnv();
    const res = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: publishableKey },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error(`[health] Supabase が ${res.status} を返しました`);
      return { ok: false };
    }
    return { ok: true, project: projectLabel(url) };
  } catch (error) {
    // 詳しい原因はサーバーのログにだけ残す。外には出さない
    console.error("[health] Supabase に届きません", error);
    return { ok: false };
  }
}

// どのプロジェクトにつながっているかを見分けるための短い目印（先頭の6文字だけ）
function projectLabel(url: string): string {
  const host = new URL(url).hostname;
  return host.split(".")[0].slice(0, 6);
}

// 試し（#20）: 検査の変更をなくす
