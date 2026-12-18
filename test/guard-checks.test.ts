import { describe, expect, it } from "vitest";
import {
  buildComment,
  findGuardedChanges,
  MARKER,
} from "../.github/scripts/guard-checks.mjs";

// GitHub の API（PR で変わったファイルの一覧）が返す形のうち、判定に使う所だけ
type ChangedFile = {
  filename: string;
  status: "added" | "modified" | "removed" | "renamed";
  deletions: number;
  previous_filename?: string;
};

const modified = (filename: string, deletions = 1): ChangedFile => ({
  filename,
  status: "modified",
  deletions,
});
const added = (filename: string): ChangedFile => ({
  filename,
  status: "added",
  deletions: 0,
});

const scripts = { check: "npm run typecheck && npm run lint && npm run test" };

// 知らせに出るファイルの名前だけを取り出す
function flagged(
  files: ChangedFile[],
  packageScripts?: { before: unknown; after: unknown },
): string[] {
  return findGuardedChanges({ files, packageScripts }).map((f) => f.file);
}

describe("チケットの確かめ方（#20）", () => {
  it("`eslint.config.mjs` を1行変える → 知らせが出る", () => {
    expect(flagged([modified("eslint.config.mjs")])).toEqual([
      "eslint.config.mjs",
    ]);
  });

  it("既存のテストの期待する値を書き換える → 知らせが出る", () => {
    // 行の書き換えは、差分では「1行消して1行足す」になる
    expect(flagged([modified("test/supabase-env.test.ts", 1)])).toEqual([
      "test/supabase-env.test.ts",
    ]);
  });

  it("新しいテストのファイルを足すだけ → 知らせが出ない", () => {
    expect(flagged([added("test/todo-delete.test.ts")])).toEqual([]);
  });

  it("`src/` だけを変える → 知らせが出ない", () => {
    expect(
      flagged([modified("src/app/page.tsx"), added("src/lib/auth.ts")]),
    ).toEqual([]);
  });

  it("`package.json` の `scripts` を変える → 知らせが出る", () => {
    expect(
      flagged([modified("package.json")], {
        before: scripts,
        after: { check: "npm run typecheck && npm run lint" },
      }),
    ).toEqual(["package.json"]);
  });

  it("`package.json` にライブラリを足すだけ → 知らせが出ない", () => {
    expect(
      flagged([modified("package.json"), modified("package-lock.json")], {
        before: scripts,
        after: { ...scripts },
      }),
    ).toEqual([]);
  });
});

describe("検査の設定ファイルが変わった PR に、知らせが出る", () => {
  it.each([
    "eslint.config.mjs",
    "vitest.config.mts",
    "tsconfig.json",
    "next.config.ts",
    ".github/workflows/ci.yml",
    ".github/scripts/guard-checks.mjs",
    ".github/pull_request_template.md",
    ".husky/pre-commit",
  ])("%s を変える → 知らせが出る", (filename) => {
    expect(flagged([modified(filename)])).toEqual([filename]);
  });

  it("設定ファイルは、足しても・消しても・名前を変えても知らせが出る", () => {
    expect(
      flagged([
        added(".github/workflows/extra.yml"),
        { filename: ".husky/pre-commit", status: "removed", deletions: 1 },
        {
          filename: "eslint.config.old.mjs",
          previous_filename: "eslint.config.mjs",
          status: "renamed",
          deletions: 0,
        },
      ]),
    ).toEqual([
      ".github/workflows/extra.yml",
      ".husky/pre-commit",
      "eslint.config.old.mjs",
    ]);
  });

  it("名前が似ているだけの、対象でないファイルでは知らせが出ない", () => {
    expect(
      flagged([
        modified("src/tsconfig.json"),
        modified("docs/eslint.config.mjs"),
        modified("README.md"),
        modified("package-lock.json"),
        modified(".env.example"),
      ]),
    ).toEqual([]);
  });
});

describe("前からあるテストの行を消す・書き換えると、知らせが出る", () => {
  it("テストのファイルを消す → 知らせが出る", () => {
    expect(
      flagged([
        { filename: "test/supabase-env.test.ts", status: "removed", deletions: 40 },
      ]),
    ).toEqual(["test/supabase-env.test.ts"]);
  });

  it("中身が空のテストのファイルを消す（消えた行が 0）→ 知らせが出る", () => {
    expect(
      findGuardedChanges({
        files: [{ filename: "test/empty.test.ts", status: "removed", deletions: 0 }],
      }),
    ).toEqual([{ file: "test/empty.test.ts", reason: "テストを消した" }]);
  });

  it("テストのファイルの名前を変える・test/ の外へ動かす → 知らせが出る", () => {
    expect(
      flagged([
        {
          filename: "docs/old-test.txt",
          previous_filename: "test/supabase-env.test.ts",
          status: "renamed",
          deletions: 0,
        },
      ]),
    ).toEqual(["docs/old-test.txt"]);
  });

  it("test/ の外に置いたテスト（*.test.ts・*.test.tsx）も、書き換えると知らせが出る", () => {
    expect(
      flagged([
        modified("src/features/todo/add.test.ts"),
        modified("src/features/todo/list.test.tsx"),
      ]),
    ).toEqual([
      "src/features/todo/add.test.ts",
      "src/features/todo/list.test.tsx",
    ]);
  });
});

describe("テストを足すだけの PR には、知らせが出ない", () => {
  it("前からあるテストのファイルに、行を足すだけ → 知らせが出ない", () => {
    expect(flagged([modified("test/supabase-env.test.ts", 0)])).toEqual([]);
  });
});

describe("package.json", () => {
  it("scripts の並び順が変わっただけでは、知らせが出ない", () => {
    expect(
      flagged([modified("package.json")], {
        before: { a: "1", b: "2" },
        after: { b: "2", a: "1" },
      }),
    ).toEqual([]);
  });

  it("scripts を足す・消す → 知らせが出る", () => {
    expect(
      flagged([modified("package.json")], {
        before: { a: "1" },
        after: { a: "1", b: "2" },
      }),
    ).toEqual(["package.json"]);
    expect(
      flagged([modified("package.json")], { before: { a: "1" }, after: {} }),
    ).toEqual(["package.json"]);
  });

  it("scripts を読めなかったときは、変わったものとして知らせる（黙って通さない）", () => {
    expect(flagged([modified("package.json")])).toEqual(["package.json"]);
    expect(
      flagged([modified("package.json")], { before: scripts, after: undefined }),
    ).toEqual(["package.json"]);
  });

  it("package.json を消す → 知らせが出る", () => {
    expect(
      flagged([{ filename: "package.json", status: "removed", deletions: 30 }]),
    ).toEqual(["package.json"]);
  });
});

describe("知らせの文面", () => {
  it("変わったファイルの名前と、理由が並ぶ", () => {
    const body = buildComment(
      findGuardedChanges({
        files: [modified("eslint.config.mjs"), modified("test/a.test.ts", 3)],
      }),
    );

    expect(body).toContain(MARKER);
    expect(body).toContain("この PR は検査を変えています");
    expect(body).toContain("`eslint.config.mjs`");
    expect(body).toContain("`test/a.test.ts`");
    expect(body).toContain("3行");
  });

  it("検査の変更がなくなったら、その旨を出す", () => {
    const body = buildComment([]);

    expect(body).toContain(MARKER);
    expect(body).toContain("検査の変更はなくなりました");
    expect(body).not.toContain("この PR は検査を変えています");
  });

  it("ファイル名に含まれる記号で、文面が崩れない", () => {
    const body = buildComment(
      findGuardedChanges({ files: [modified(".github/a`b\n<!-- x -->.yml")] }),
    );

    expect(body.split("\n").filter((l) => l.startsWith("- "))).toHaveLength(1);
    expect(body).not.toContain("<!-- x -->");
    // 目印のほかに、タグやコメントとして読まれる記号が残っていない
    const rest = body.replace(MARKER, "");
    expect(rest).not.toContain("<");
    expect(rest).not.toContain(">");
    expect(rest).toContain("a\\`b");
  });

  it("ファイル名に @名前 や #番号 が入っていても、人への通知や Issue へのリンクにならない", () => {
    const body = buildComment(
      findGuardedChanges({
        files: [
          {
            filename: "docs/moved.txt",
            previous_filename: "test/@someone #1.test.ts",
            status: "renamed",
            deletions: 0,
          },
          modified(".github/@someone #1 <x>.yml"),
        ],
      }),
    );

    // 等幅（` `）の外に、@ と # がそのまま残っていない
    const outsideCode = body.replace(MARKER, "").replace(/`[^`\n]*`/g, "");
    expect(outsideCode).not.toMatch(/@someone/);
    expect(outsideCode).not.toMatch(/#1/);
    expect(body).toContain("&#64;someone &#35;1");
  });
});

describe("変わったファイルが多すぎるとき", () => {
  it("GitHub が返す上限（3000件）に達していたら、見切れていないことを知らせる（黙って通さない）", () => {
    const many = Array.from({ length: 3000 }, (_, i) => added(`src/f${i}.ts`));

    const findings = findGuardedChanges({ files: many });

    expect(findings).toHaveLength(1);
    expect(findings[0].reason).toContain("全部は見られていません");
  });

  it("上限より少なければ、その知らせは出ない", () => {
    const many = Array.from({ length: 2999 }, (_, i) => added(`src/f${i}.ts`));

    expect(findGuardedChanges({ files: many })).toEqual([]);
  });
});
