// Pure money logic, all in integer pence to avoid float drift.
export const toPence = (n: number) => Math.round(n * 100);
export const fromPence = (p: number) => p / 100;

export function splitEqual(amount: number, userIds: string[]): { user_id: string; amount: number }[] {
  if (userIds.length === 0) return [];
  const total = toPence(amount);
  const base = Math.floor(total / userIds.length);
  let rem = total - base * userIds.length;
  return userIds.map((id) => {
    const extra = rem > 0 ? 1 : 0;
    rem -= extra;
    return { user_id: id, amount: fromPence(base + extra) };
  });
}

export function sumsMatch(amount: number, parts: number[]) {
  return toPence(amount) === parts.reduce((a, b) => a + toPence(b), 0);
}

export interface SplitRow {
  user_id: string;
  amount: number;
  settled: boolean;
  payer: string;
}

/** Net balance per user: positive = owed money, negative = owes money. Only unsettled splits count. */
export function netBalances(splits: SplitRow[]): Record<string, number> {
  const net: Record<string, number> = {};
  for (const s of splits) {
    if (s.settled || s.user_id === s.payer) continue;
    const p = toPence(s.amount);
    net[s.payer] = (net[s.payer] ?? 0) + p;
    net[s.user_id] = (net[s.user_id] ?? 0) - p;
  }
  return Object.fromEntries(Object.entries(net).map(([k, v]) => [k, fromPence(v)]));
}

/** What `me` owes each housemate (positive) or is owed (negative), pairwise. */
export function pairwise(me: string, splits: SplitRow[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of splits) {
    if (s.settled || s.user_id === s.payer) continue;
    const p = toPence(s.amount);
    if (s.user_id === me) out[s.payer] = (out[s.payer] ?? 0) + p;
    else if (s.payer === me) out[s.user_id] = (out[s.user_id] ?? 0) - p;
  }
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== 0).map(([k, v]) => [k, fromPence(v)]));
}

export const gbp = (n: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(n);
