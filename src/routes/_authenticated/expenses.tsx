import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold, useInvalidate } from "@/lib/household";
import { useExpenses } from "@/lib/queries";
import { gbp, netBalances, pairwise, splitEqual, sumsMatch, toPence, fromPence } from "@/lib/split";
import { todayISO } from "@/lib/dates";
import { PageHeader, Empty } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { NativeSelect } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/expenses")({
  head: pageHead("Expenses", "Shared expenses, splits and balances."),
  component: ExpensesPage,
});

function ExpensesPage() {
  const { ctx, nameOf } = useHousehold();
  const me = ctx!.user.id;
  const { data: expenses, isLoading } = useExpenses();
  const invalidate = useInvalidate();
  const [filter, setFilter] = useState<"all" | "open" | "settled">("all");

  const splits = useMemo(() => (expenses ?? []).flatMap((e) => e.expense_splits.map((s) => ({ ...s, payer: e.paid_by }))), [expenses]);
  const pw = pairwise(me, splits);
  const net = netBalances(splits);

  async function settleUp(other: string) {
    const { error } = await supabase.rpc("settle_up", { _other: other });
    if (error) { toast.error(errMsg(error)); return; }
    toast.success(`Settled up with ${nameOf(other)}`);
    invalidate();
  }
  async function toggleSplit(id: string, settled: boolean) {
    const { error } = await supabase.from("expense_splits").update({ settled, settled_at: settled ? new Date().toISOString() : null }).eq("id", id);
    if (error) { toast.error(errMsg(error)); return; }
    invalidate();
  }
  async function remove(id: string) {
    if (!confirm("Delete this expense?")) return;
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) { toast.error(errMsg(error)); return; }
    invalidate();
  }

  const list = (expenses ?? []).filter((e) => {
    const open = e.expense_splits.some((s) => !s.settled);
    return filter === "all" || (filter === "open" ? open : !open);
  });

  return (
    <div>
      <PageHeader title="Expenses" subtitle="Who paid, who owes, and settling up." action={<AddExpense onDone={invalidate} />} />

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card-surface p-5">
          <h2 className="mb-4 font-semibold">Your balances</h2>
          {Object.keys(pw).length === 0 ? <Empty>You're all square.</Empty> : (
            <ul className="space-y-3">
              {Object.entries(pw).map(([uid, v]) => (
                <li key={uid} className="flex items-center gap-3">
                  <Avatar name={nameOf(uid)} color={ctx!.members.find((m) => m.user_id === uid)?.avatar_color} size="sm" />
                  <div className="flex-1 text-sm">{v > 0 ? `You owe ${nameOf(uid)}` : `${nameOf(uid)} owes you`}
                    <p className={`font-semibold tabular-nums ${v > 0 ? "text-destructive" : "text-success"}`}>{gbp(Math.abs(v))}</p></div>
                  <Button size="sm" variant="outline" onClick={() => settleUp(uid)}>Settle up</Button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card-surface p-5">
          <h2 className="mb-4 font-semibold">Household totals</h2>
          <ul className="space-y-2.5">
            {ctx!.members.map((m) => {
              const v = net[m.user_id] ?? 0;
              return (
                <li key={m.user_id} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2"><Avatar name={m.display_name} color={m.avatar_color} size="sm" />{m.display_name}</span>
                  <span className={`font-semibold tabular-nums ${v > 0 ? "text-success" : v < 0 ? "text-destructive" : "text-muted-foreground"}`}>{v > 0 ? "+" : ""}{gbp(v)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="mb-3 mt-8 flex items-center justify-between">
        <h2 className="font-semibold">History</h2>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
          <TabsList><TabsTrigger value="all">All</TabsTrigger><TabsTrigger value="open">Outstanding</TabsTrigger><TabsTrigger value="settled">Settled</TabsTrigger></TabsList>
        </Tabs>
      </div>
      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : list.length === 0 ? <Empty>No expenses here yet.</Empty> : (
        <ul className="space-y-3">
          {list.map((e) => (
            <li key={e.id} className="card-surface p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{e.description}</p>
                  <p className="text-xs text-muted-foreground">{nameOf(e.paid_by)} paid · {new Date(e.expense_date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · {e.split_type === "equal" ? "Split equally" : "Custom split"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-semibold tabular-nums">{gbp(Number(e.amount))}</span>
                  {(e.created_by === me || e.paid_by === me) && <button onClick={() => remove(e.id)} aria-label="Delete expense" className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-destructive"><Trash2 className="h-4 w-4" /></button>}
                </div>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {e.expense_splits.map((s) => {
                  const isPayer = s.user_id === e.paid_by;
                  const canToggle = !isPayer && (s.user_id === me || e.paid_by === me);
                  return (
                    <li key={s.id}>
                      <button disabled={!canToggle} onClick={() => toggleSplit(s.id, !s.settled)}
                        className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs transition-colors ${s.settled ? "bg-success-soft text-foreground" : "bg-warning-soft"} ${canToggle ? "hover:ring-1 hover:ring-ring" : "cursor-default"}`}
                        title={canToggle ? (s.settled ? "Mark as outstanding" : "Mark as settled") : undefined}>
                        {s.settled && <Check className="h-3 w-3" />}{nameOf(s.user_id)} · {gbp(Number(s.amount))}{isPayer ? " (paid)" : ""}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AddExpense({ onDone }: { onDone: () => void }) {
  const { ctx } = useHousehold();
  const members = ctx!.members;
  const [open, setOpen] = useState(false);
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [paidBy, setPaidBy] = useState(ctx!.user.id);
  const [mode, setMode] = useState<"equal" | "custom">("equal");
  const [included, setIncluded] = useState<string[]>(members.map((m) => m.user_id));
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const amt = Number(amount) || 0;
  const equal = splitEqual(amt, included);
  const customTotal = fromPence(included.reduce((a, id) => a + toPence(Number(custom[id]) || 0), 0));

  function reset() {
    setDesc(""); setAmount(""); setDate(todayISO()); setPaidBy(ctx!.user.id); setMode("equal");
    setIncluded(members.map((m) => m.user_id)); setCustom({});
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (amt <= 0) { toast.error("Enter an amount above £0"); return; }
    if (included.length === 0) { toast.error("Choose who shares this cost"); return; }
    const splits = mode === "equal" ? equal : included.map((id) => ({ user_id: id, amount: Number(custom[id]) || 0 }));
    if (!sumsMatch(amt, splits.map((s) => s.amount))) { toast.error(`Custom amounts add up to ${gbp(customTotal)}, not ${gbp(amt)}`); return; }
    setBusy(true);
    const { error } = await supabase.rpc("create_expense", { _description: desc, _amount: amt, _paid_by: paidBy, _split_type: mode, _date: date, _splits: splits });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Expense added");
    reset(); setOpen(false); onDone();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="accent"><Plus /> Add expense</Button></DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl">
        <DialogHeader><DialogTitle>New expense</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="d">What was it?</Label><Input id="d" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Big Tesco shop" required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="a">Amount (£)</Label><Input id="a" type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></div>
            <div className="space-y-1.5"><Label htmlFor="dt">Date</Label><Input id="dt" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="pb">Paid by</Label>
            <NativeSelect id="pb" value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
              {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}
            </NativeSelect>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between"><Label>Split between</Label>
              <Tabs value={mode} onValueChange={(v) => setMode(v as "equal" | "custom")}><TabsList><TabsTrigger value="equal">Equally</TabsTrigger><TabsTrigger value="custom">Custom</TabsTrigger></TabsList></Tabs>
            </div>
            <ul className="space-y-2 rounded-xl bg-secondary p-3">
              {members.map((m) => {
                const on = included.includes(m.user_id);
                return (
                  <li key={m.user_id} className="flex items-center gap-3">
                    <Checkbox id={`m-${m.user_id}`} checked={on} onCheckedChange={(c) => setIncluded((p) => c ? [...p, m.user_id] : p.filter((x) => x !== m.user_id))} />
                    <label htmlFor={`m-${m.user_id}`} className="flex-1 text-sm">{m.display_name}</label>
                    {mode === "equal" ? (
                      <span className="text-sm tabular-nums text-muted-foreground">{on ? gbp(equal.find((s) => s.user_id === m.user_id)?.amount ?? 0) : "—"}</span>
                    ) : (
                      <Input aria-label={`Amount for ${m.display_name}`} className="h-8 w-24 text-right" type="number" step="0.01" min="0" disabled={!on}
                        value={custom[m.user_id] ?? ""} onChange={(e) => setCustom((p) => ({ ...p, [m.user_id]: e.target.value }))} />
                    )}
                  </li>
                );
              })}
            </ul>
            {mode === "custom" && (
              <p className={`text-xs ${sumsMatch(amt, [customTotal]) ? "text-success" : "text-destructive"}`}>
                {gbp(customTotal)} of {gbp(amt)} assigned{!sumsMatch(amt, [customTotal]) && ` · ${gbp(amt - customTotal)} left`}
              </p>
            )}
          </div>
          <Button className="w-full" disabled={busy}>{busy ? "Saving…" : "Save expense"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
