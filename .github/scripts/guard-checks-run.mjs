// PR が検査の側のファイルを変えていたら、PR にコメントで知らせる（GitHub とのやり取りの側）。
// 判定の中身は guard-checks.mjs。
//
// このジョブには PR への書き込みの権限がある。なので、PR のコードは取ってこないし、動かさない。
// 変わったファイルの一覧も、package.json の中身も、GitHub の API から「読む」だけにする。

import { appendFileSync } from "node:fs";
import { buildComment, findGuardedChanges, MARKER } from "./guard-checks.mjs";

const API = "https://api.github.com";
const BOT = "github-actions[bot]";

/**
 * @param {string} name
 * @param {RegExp} shape
 */
function env(name, shape) {
  const value = process.env[name] ?? "";
  if (!shape.test(value)) {
    throw new Error(`環境変数 ${name} が、決めた形になっていません。`);
  }
  return value;
}

const token = env("GITHUB_TOKEN", /^\S+$/);
const repo = env("GITHUB_REPOSITORY", /^[\w.-]+\/[\w.-]+$/);
const prNumber = env("PR_NUMBER", /^\d+$/);
const baseSha = env("BASE_SHA", /^[0-9a-f]{40}$/);
const headSha = env("HEAD_SHA", /^[0-9a-f]{40}$/);
// フォークからの PR では、GitHub が書き込みの権限を渡さない
const fromFork = process.env.FROM_FORK === "true";

/**
 * @param {string} path
 * @param {{ method?: string, body?: unknown, raw?: boolean }} [options]
 */
async function api(path, { method = "GET", body, raw = false } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "user-agent": "guard-checks",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const error = new Error(`GitHub の API が ${res.status} を返しました: ${method} ${path}`);
    Object.assign(error, { status: res.status });
    throw error;
  }
  return raw ? res.text() : res.json();
}

// 1ページ 100 件ずつ、なくなるまで読む
/** @param {string} path */
async function listAll(path) {
  const all = [];
  for (let page = 1; page <= 50; page++) {
    const items = await api(`${path}?per_page=100&page=${page}`);
    all.push(...items);
    if (items.length < 100) return all;
  }
  throw new Error(`件数が多すぎて、最後まで読めませんでした: ${path}`);
}

// package.json の scripts を、PR の前と後で読む。読めなかったら undefined（＝変わったものとして知らせる）
async function readPackageScripts() {
  try {
    // PR の差分は「枝分かれした所」と比べたもの。向き先の先頭と比べると、main 側の変更まで拾ってしまう
    const compare = await api(`/repos/${repo}/compare/${baseSha}...${headSha}`);
    const mergeBase = compare.merge_base_commit.sha;
    /** @param {string} ref */
    const scriptsAt = async (ref) =>
      JSON.parse(await api(`/repos/${repo}/contents/package.json?ref=${ref}`, { raw: true }))
        .scripts ?? {};
    return { before: await scriptsAt(mergeBase), after: await scriptsAt(headSha) };
  } catch (error) {
    console.log(`package.json の scripts を読めませんでした: ${message(error)}`);
    return undefined;
  }
}

/** @param {unknown} error */
function message(error) {
  return error instanceof Error ? error.message : String(error);
}

/** @param {string} text */
function summary(text) {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  }
}

const files = await listAll(`/repos/${repo}/pulls/${prNumber}/files`);
const touchesPackageJson = files.some(
  (/** @type {{ filename: string, status: string }} */ f) =>
    f.filename === "package.json" && f.status === "modified",
);
const packageScripts = touchesPackageJson ? await readPackageScripts() : undefined;

const findings = findGuardedChanges({ files, packageScripts });
const body = buildComment(findings);

const comments = await listAll(`/repos/${repo}/issues/${prNumber}/comments`);
const existing = comments.find(
  (/** @type {{ body?: string, user?: { login?: string } }} */ c) =>
    c.user?.login === BOT && c.body?.includes(MARKER),
);

summary(`変わったファイル: ${files.length} 件 ／ 検査の側: ${findings.length} 件`);
for (const finding of findings) {
  summary(`- ${finding.file} — ${finding.reason}`);
}

try {
  if (existing) {
    // 前に知らせを出している。中身が変わったときだけ書き換える（なくなったときも、その旨に書き換える）
    if (existing.body !== body) {
      await api(`/repos/${repo}/issues/comments/${existing.id}`, { method: "PATCH", body: { body } });
      summary("コメントを書き換えました。");
    } else {
      summary("コメントは前と同じなので、そのままにしました。");
    }
  } else if (findings.length > 0) {
    await api(`/repos/${repo}/issues/${prNumber}/comments`, { method: "POST", body: { body } });
    summary("コメントを書きました。");
  } else {
    summary("検査の側の変更はありません。コメントは書きません。");
  }
} catch (error) {
  // 自分のリポジトリの PR で書けないのは、設定の間違い。黙って通さない
  if (!fromFork) throw error;
  summary("フォークからの PR なので、コメントは書けませんでした。");
}

// フォークからの PR では、コメントを書けない（GitHub が書き込みの権限を渡さない）。
// コメントの代わりに、このジョブを赤にして PR の検査の一覧に出す。実行ログの中だけに埋もれさせない。
// 必須の検査ではないので、マージは止まらない。
// 上でコメントを書けたかどうかには頼らない（前のコメントと同じ文面で、書き込みを省いた場合も赤にする）
if (fromFork && findings.length > 0) {
  const names = findings.map((f) => f.file.replace(/[\r\n%:,]/g, " ")).join(" ／ ");
  console.log(
    `::error title=この PR は検査を変えています::${names}（フォークからの PR なので、コメントでは知らせられません。差分を確かめてください）`,
  );
  process.exitCode = 1;
}
