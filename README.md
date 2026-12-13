# todo-app

ログインして、自分の ToDo を追加・完了・削除できるアプリ。

チケット → ブランチ → PR という、チーム開発と同じ手順で作ることを目的にしている。

## 動かし方

1. `npm install`
2. `npm run dev`
3. http://localhost:3000 を開く

Node.js は 22 を使う（`.nvmrc`）。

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

`main` は直接編集しない。変更は必ず PR を通す。

1. Issue（チケット）を作る。完成の条件・確かめ方・触らない範囲を書く
2. `main` から作業ブランチを切る（`feature/<Issue番号>-<内容>`）
3. 実装してコミットする（コミット前に `npm run check` が走る）
4. 作業ブランチを push して、PR を出す（`Closes #<番号>` を書く）
5. CI が緑になったのを確かめ、差分を読んで、マージする

## 環境

| 何 | どこ |
|---|---|
| リポジトリ・チケット・CI | https://github.com/saruta-cro/todo-app |
| ホスティング | Vercel（まだつないでいない） |
| DB・認証 | Supabase（まだつないでいない） |
