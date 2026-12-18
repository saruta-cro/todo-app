// 試し（#18）: コードスキャン（CodeQL）が、危ない書き方を見つけるかを確かめるためのファイル。
// どこからも読み込まない。マージしない。確かめたら PR ごと消す。

// 正規表現の中の「.」を無効にしていない（www.example.com は wwwXexample.com にも合う）
export function isTrustedUrl(url: string): boolean {
  return /^https:\/\/www.example.com\//.test(url);
}

// 最初の1つしか置き換えない（2つ目以降の ' が残る）
export function escapeQuotes(text: string): string {
  return text.replace("'", "''");
}
