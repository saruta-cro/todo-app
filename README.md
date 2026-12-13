# todo-app

ログインして、自分の ToDo を追加・完了・削除できるアプリ。

チケット → ブランチ → PR という、チーム開発と同じ手順で作ることを目的にしている。

## 動かし方

1. `npm install`
2. `cp .env.example .env.local` して、値を入れる（下の「環境変数」）
3. `npm run dev`
4. http://localhost:3000 を開く。http://localhost:3000/api/health が `{"ok":true,…}` を返せば、Supabase につながっている

Node.js は 22 を使う（`.nvmrc`）。

## 環境変数

| 名前 | 中身 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase のプロジェクトの URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase の publishable key（ブラウザに出てよい鍵） |

値は Supabase の画面の Project Settings → API Keys にある。置き場は環境ごとに違う。

| 環境 | 値を置く所 | つなぐ先 |
|---|---|---|
| 手元 | `.env.local`（git に入らない） | 開発用のプロジェクト |
| 確認用 URL | Vercel の環境変数（Preview） | 開発用のプロジェクト |
| 本番 | Vercel の環境変数（Production） | 本番用のプロジェクト |

秘密の鍵（secret key）は、コード・コミット・Issue・PR に書かない。

## コマンド

| コマンド | 何をするか |
|---|---|
| `npm run dev` | 開発用に起動する |
| `npm run check` | 検査（型チェック → lint → テスト）。コミット前に自動で走る |
| `npm run build` | 本番用にビルドする |
| `npm run typecheck` / `lint` / `test` | 検査を1つずつ流す |

## どこに何を置くか

- `src/app/` — 画面と API。フォルダが URL になる。処理の中身は書かず、`src/features/` を呼ぶ
- `src/features/<機能の名前>/` — 機能ごとの処理と、その機能だけが使う部品
- `src/components/ui/` — どの機能からも使う共通の部品
- `src/lib/` — どの機能からも使う共通の処理
- `test/` — 単体テスト（`*.test.ts`）
- `docs/adr/` — 設計上の決定の記録（1決定＝1枚）

分け方の理由は `docs/adr/0002-folder-structure.md`。

## 開発の進め方

`main` は直接編集しない。変更は必ず PR を通す。分担・テストの進め方・レビューで見る所などの詳しい説明は、[`docs/dev-flow.md`](docs/dev-flow.md)。テストの種類と、それぞれが何を担保するかは、[`docs/testing.md`](docs/testing.md)。

1. Issue（チケット）を作る。完成の条件・確かめ方・触らない範囲を書く
2. `main` から作業ブランチを切る（`feature/<Issue番号>-<内容>`）
3. 実装してコミットする（コミット前に `npm run check` が走る）
4. 作業ブランチを push して、PR を出す（`Closes #<番号>` を書く）
5. CI が緑になったのを確かめ、確認用 URL で動きを見て、差分を読んで、マージする

`main` にはブランチ保護をかけている（GitHub の Settings → Branches）。

- PR を通さない push は断られる
- CI の `check` が緑で、最新の `main` を取り込んでいないと、マージできない
- 管理者にも例外なく適用される

## 環境

| 何 | どこ |
|---|---|
| リポジトリ・チケット・CI | https://github.com/saruta-cro/todo-app |
| 本番 | https://todo-app-nu-two-78.vercel.app |
| ホスティング | Vercel。`main` に入ると本番に出る。PR を出すと、その PR 専用の確認用 URL が発行される |
| DB・認証 | Supabase（開発用と本番用の2つ。つなぐ入口は `src/lib/supabase/`） |
