import { describe, expect, it } from "vitest";

// 検査の仕組み（npm run check・コミット前フック・CI）が動いていることを確かめるためのテスト。
// 本物のテストを1本書いたら、このファイルは消す。
describe("テストの仕組み", () => {
  it("テストが実行される", () => {
    expect(1 + 1).toBe(2);
  });
});
