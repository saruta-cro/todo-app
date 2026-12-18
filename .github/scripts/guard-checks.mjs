// PR が「検査の側」のファイルを変えたかどうかを判定する（判定だけ。GitHub とのやり取りは guard-checks-run.mjs）。
//
// 検査が全部緑でも、検査そのものが弱くなっていれば意味がない。
// ここは「変わったかどうか」をファイルの名前と行数だけで決める。変更が正しいかどうかは、人が見る。
//
// このファイルは、ライブラリを入れずに Node だけで動かす（CI では npm ci をしないジョブから呼ぶ）。

/**
 * GitHub の API（PR で変わったファイルの一覧）が返す形のうち、判定に使う所。
 * @typedef {object} ChangedFile
 * @property {string} filename 今の名前
 * @property {string} status "added" | "modified" | "removed" | "renamed" など
 * @property {number} deletions 消えた行の数（行の書き換えは「1行消して1行足す」と数えられる）
 * @property {string} [previous_filename] 名前を変えたときの、前の名前
 */

/**
 * @typedef {object} Finding
 * @property {string} file 知らせに出すファイルの名前
 * @property {string} reason なぜ知らせるか
 */

// コメントを探すための目印（画面には出ない）
export const MARKER = "<!-- guard-checks -->";

// 少しでも変わったら知らせる、検査の設定ファイル
const CONFIG_FILES = new Set([
  "eslint.config.mjs",
  "vitest.config.mts",
  "tsconfig.json",
  "next.config.ts",
]);
const CONFIG_DIRS = [".github/", ".husky/"];

const PACKAGE_JSON = "package.json";

// PR で変わったファイルの一覧を、GitHub の API が返してくれる上限
const MAX_FILES = 3000;

/** @param {string | undefined} name */
function isConfig(name) {
  if (!name) return false;
  return CONFIG_FILES.has(name) || CONFIG_DIRS.some((dir) => name.startsWith(dir));
}

/** @param {string | undefined} name */
function isTest(name) {
  if (!name) return false;
  return name.startsWith("test/") || /\.test\.tsx?$/.test(name);
}

// 並び順の違いを無視して、scripts の中身を比べられる形にする。読めないものは null
/** @param {unknown} scripts */
function normalizeScripts(scripts) {
  if (scripts === null || typeof scripts !== "object" || Array.isArray(scripts)) {
    return null;
  }
  const entries = Object.entries(scripts).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return JSON.stringify(entries);
}

/**
 * 変わったファイルの一覧から、知らせるものを選ぶ。
 * @param {object} input
 * @param {ChangedFile[]} input.files PR で変わったファイル
 * @param {{ before: unknown, after: unknown }} [input.packageScripts]
 *   package.json の scripts（PR の前と後）。読めなかったときは渡さない
 * @returns {Finding[]}
 */
export function findGuardedChanges({ files, packageScripts }) {
  /** @type {Finding[]} */
  const findings = [];

  // 上限に達していたら、それより先のファイルは一覧に入っていない。見ていないものを「変更なし」と言わない
  if (files.length >= MAX_FILES) {
    findings.push({
      file: "（変わったファイルが多すぎます）",
      reason: `GitHub が返す上限（${MAX_FILES}件）に達したので、全部は見られていません。検査の側のファイルは、差分を直接確かめてください`,
    });
  }

  for (const file of files) {
    const { filename, status, deletions } = file;
    const previous = status === "renamed" ? file.previous_filename : undefined;

    if (isConfig(filename) || isConfig(previous)) {
      findings.push({ file: filename, reason: describe("検査の設定を", status, previous) });
      continue;
    }

    if (filename === PACKAGE_JSON || previous === PACKAGE_JSON) {
      const reason = packageJsonReason(status, packageScripts);
      if (reason) findings.push({ file: filename, reason });
      continue;
    }

    // 前からあるテストを、消した・動かした
    if (status === "removed" && isTest(filename)) {
      findings.push({ file: filename, reason: "テストを消した" });
      continue;
    }
    if (isTest(previous)) {
      findings.push({
        file: filename,
        reason: `テストの名前・置き場を変えた（前: ${previous}）`,
      });
      continue;
    }

    // 前からあるテストの行を、消した・書き換えた。
    // 足しただけ（新しいファイル・行の追加だけ）は、消えた行が 0 なので知らせない
    if (isTest(filename) && deletions > 0) {
      findings.push({
        file: filename,
        reason: `前からあるテストを${deletions}行、消した・書き換えた`,
      });
    }
  }

  return findings;
}

/**
 * @param {string} what
 * @param {string} status
 * @param {string | undefined} previous
 */
function describe(what, status, previous) {
  if (status === "added") return `${what}足した`;
  if (status === "removed") return `${what}消した`;
  if (previous) return `${what}変えた（名前も変えた。前: ${previous}）`;
  return `${what}変えた`;
}

/**
 * package.json は、ライブラリの追加・更新でもよく変わる。scripts が変わったときだけ知らせる。
 * @param {string} status
 * @param {{ before: unknown, after: unknown } | undefined} packageScripts
 * @returns {string | null}
 */
function packageJsonReason(status, packageScripts) {
  if (status === "removed") return "package.json を消した";
  if (status === "renamed") return "package.json の名前を変えた";
  if (status === "added") return "package.json を足した";

  const before = normalizeScripts(packageScripts?.before);
  const after = normalizeScripts(packageScripts?.after);
  // 読めなかったときは、黙って通さない
  if (before === null || after === null) {
    return "scripts を読めなかったので、変わったものとして知らせる";
  }
  return before === after ? null : "scripts（検査のコマンド）を変えた";
}

// ファイルの名前は PR を出した人が自由に付けられる。文面（Markdown）を崩す記号を無効にする
/** @param {string} text */
function escapeText(text) {
  return text
    .replace(/[\r\n\t]+/g, " ")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    // #番号 は Issue へのリンクに、@名前 は人への通知になる。文字として出す
    .replace(/#/g, "&#35;")
    .replace(/@/g, "&#64;")
    .replace(/[\\`*_[\]]/g, "\\$&");
}

// ふつうの名前は等幅で出す。記号が入っている名前は、無効にしてそのまま出す
/** @param {string} name */
function formatName(name) {
  return /^[\w.\-/@() +,=~]+$/.test(name) ? `\`${name}\`` : escapeText(name);
}

/**
 * PR に出すコメントの文面を作る。
 * @param {Finding[]} findings
 * @returns {string}
 */
export function buildComment(findings) {
  if (findings.length === 0) {
    return [
      MARKER,
      "✅ **検査の変更はなくなりました**",
      "",
      "前の push では検査の側のファイルが変わっていましたが、今の差分には入っていません。",
    ].join("\n");
  }

  return [
    MARKER,
    "⚠️ **この PR は検査を変えています**",
    "",
    ...findings.map((f) => `- ${formatName(f.file)} — ${escapeText(f.reason)}`),
    "",
    "検査（テスト・lint や型の設定・CI・フック）が弱くなっていないかを、マージの前に確かめてください。",
    "この知らせは、マージを止めません。変更が正しいかどうかは、差分を見て判断します。",
  ].join("\n");
}
