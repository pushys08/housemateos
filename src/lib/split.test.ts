import { describe, expect, it } from "vitest";
import { netBalances, pairwise, splitEqual, sumsMatch } from "./split";

describe("expense splitting", () => {
  it("splits £10 equally between 3 and keeps every penny", () => {
    const s = splitEqual(10, ["a", "b", "c"]);
    expect(s.map((x) => x.amount)).toEqual([3.34, 3.33, 3.33]);
  });
  it("custom amounts must add up to the total", () => {
    expect(sumsMatch(30, [10, 20])).toBe(true);
    expect(sumsMatch(30, [10, 19.99])).toBe(false);
  });
  it("balances ignore settled splits and the payer's own share", () => {
    const rows = [
      { user_id: "a", amount: 10, settled: false, payer: "a" },
      { user_id: "b", amount: 10, settled: false, payer: "a" },
      { user_id: "c", amount: 10, settled: true, payer: "a" },
    ];
    expect(netBalances(rows)).toEqual({ a: 10, b: -10 });
  });
  it("pairwise nets debts in both directions", () => {
    const rows = [
      { user_id: "b", amount: 15, settled: false, payer: "a" },
      { user_id: "a", amount: 5, settled: false, payer: "b" },
    ];
    expect(pairwise("a", rows)).toEqual({ b: -10 });
  });
});
