# todo-app

@AGENTS.md

## コマンド

```bash
npm run check   # 型チェック → lint → テスト。完了を言う前に必ず通す
npm run build   # ビルド
npm run dev     # 開発用に起動（http://localhost:3000）
```

## 進め方

- `main` で作業しない。Issue → `feature/<番号>-<内容>` → PR。手順は `dev-flow` スキル
- マージは、はやてさんが自分で押す。さくはマージしない
- 置き場の決まりは `README.md` の「どこに何を置くか」。理由は `docs/adr/`
- 設計上の決定をしたら、`docs/adr/` に1枚足す（既存の ADR は書き換えず、新しい番号で置き換える）

## 噛まれる所

- Next.js は 16.5。書く前に `node_modules/next/dist/docs/` の該当ページを読む（上の AGENTS.md のとおり）
- コミット前フックを飛ばさない（`--no-verify` を使わない）。飛ばしても CI で落ちる
- 公開リポジトリ。秘密の値・個人の情報をコード・コミット・Issue・PR に書かない
- `test/setup.test.ts` は仕組みの確認用。本物のテストを1本書いたら消す
