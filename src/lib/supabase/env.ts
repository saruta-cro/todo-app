// Supabase の公開してよい設定（URL と publishable key）を読む。
// 秘密鍵はここに置かない。

export type SupabaseEnv = {
  url: string;
  publishableKey: string;
};

// 使うときに呼ぶ。ファイルを読み込んだだけでは止まらないので、
// 環境変数のない CI でもビルドできる。足りないときは、呼んだ所で止まる。
export function getSupabaseEnv(): SupabaseEnv {
  // NEXT_PUBLIC_ はビルド時に文字列へ置き換わる。process.env[name] の形では置き換わらないので、
  // 1つずつ名前を書いて読む（node_modules/next/dist/docs/app/guides/environment-variables.md）
  return {
    url: required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    publishableKey: required(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ),
  };
}

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `環境変数 ${name} が設定されていません。手元では .env.local に、Vercel では環境変数の設定に入れてください（README の「環境変数」を参照）。`,
    );
  }
  return value;
}
