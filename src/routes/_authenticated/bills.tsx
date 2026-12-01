import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Repeat } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold, useInvalidate } from "@/lib/household";
import { useBills } from "@/lib/queries";
import { gbp, splitEqual } from "@/lib/split";
import { addPeriod, daysUntil, relDay, todayISO } from "@/lib/dates";
import { PageHeader, Empty } from "@/components/AppShell";
import { NativeSelect } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/bills")({
  head: pageHead("Bills", "Upcoming and paid household bills."),
  component: BillsPage,
});

type Bill = NonNullable<ReturnType<typeof useBills>["data"]>[number];

function BillsPage() {
  const { ctx } = useHousehold();
  const { data: bills, isLoading } = useBills();
  const invalidate = useInvalidate();
  const [paying, setPaying] = useState<Bill | null>(null);
  const [asExpense, setAsExpense] = useState(true);

  const unpaid = (bills ?? []).filter((b) => !b.paid);
  const paid = (bills ?? []).filter((b) => b.paid).reverse();
  const dueTotal = unpaid.reduce((a, b) => a + Number(b.amount), 0);

  async function markPaid() {
    if (!paying) return;
    const b = paying;
    const { error } = await supabase.from("bills").update({ paid: true, paid_at: new Date().toISOString() }).eq("id", b.id);
    if (error) { toast.error(errMsg(error)); return; }
    if (asExpense && Number(b.amount) > 0) {
      const ids = ctx!.members.map((m) => m.user_id);
      const { error: e2 } = await supabase.rpc("create_expense", {
        _description: b.name, _amount: Number(b.amount), _paid_by: ctx!.user.id, _split_type: "equal", _date: todayISO(), _splits: splitEqual(Number(b.amount), ids),
      });
      if (e2) toast.error(errMsg(e2));
    }
    if (b.recurrence !== "none") {
      await supabase.from("bills").insert({ household_id: b.household_id, name: b.name, amount: b.amount, due_date: addPeriod(b.due_date, b.recurrence), recurrence: b.recurrence });
    }
    toast.success(`${b.name} marked as paid`);
    setPaying(null);
    invalidate();
  }
  async function remove(id: string) {
    if (!confirm("Delete this bill?")) return;
    const { error } = await supabase.from("bills").delete().eq("id", id);
    if (error) { toast.error(errMsg(error)); return; }
    invalidate();
  }

  return (
    <div>
      <PageHeader title="Bills" subtitle={`${unpaid.length} unpaid · ${gbp(dueTotal)} due`} action={<AddBill onDone={invalidate} />} />
      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : unpaid.length === 0 ? <Empty>No unpaid bills. Add rent, energy or wifi to keep track.</Empty> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {unpaid.map((b) => {
            const d = daysUntil(b.due_date);
            return (
              <li key={b.id} className="card-surface flex items-center gap-4 p-5">
                <div className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl text-xs font-semibold ${d < 0 ? "bg-destructive text-destructive-foreground" : d <= 3 ? "bg-warning-soft" : "bg-secondary"}`}>
                  <span>{new Date(b.due_date + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric" })}</span>
                  <span className="font-normal">{new Date(b.due_date + "T00:00:00").toLocaleDateString("en-GB", { month: "short" })}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-medium">{b.name}{b.recurrence !== "none" && <Repeat className="h-3 w-3 text-muted-foreground" />}</p>
                  <p className={`text-xs ${d < 0 ? "text-destructive" : "text-muted-foreground"}`}>{relDay(b.due_date)}{b.recurrence !== "none" && ` · ${b.recurrence}`}</p>
                </div>
                <span className="font-semibold tabular-nums">{gbp(Number(b.amount))}</span>
                <Button size="sm" onClick={() => { setPaying(b); setAsExpense(true); }}>Pay</Button>
                <button onClick={() => remove(b.id)} aria-label="Delete bill" className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
              </li>
            );
          })}
        </ul>
      )}
      {paid.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 font-semibold">Paid</h2>
          <ul className="card-surface divide-y divide-border">
            {paid.slice(0, 20).map((b) => (
              <li key={b.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <span>{b.name} <span className="text-muted-foreground">· due {new Date(b.due_date + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span></span>
                <span className="tabular-nums text-muted-foreground">{gbp(Number(b.amount))}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      <Dialog open={!!paying} onOpenChange={(o) => !o && setPaying(null)}>
        <DialogContent className="rounded-2xl">
          <DialogHeader><DialogTitle>Mark {paying?.name} as paid</DialogTitle></DialogHeader>
          <label className="flex items-start gap-3 rounded-xl bg-secondary p-4 text-sm">
            <Checkbox checked={asExpense} onCheckedChange={(c) => setAsExpense(!!c)} className="mt-0.5" />
            <span>I paid it — split {paying && gbp(Number(paying.amount))} equally between all {ctx!.members.length} housemates as an expense.</span>
          </label>
          {paying?.recurrence !== "none" && <p className="text-xs text-muted-foreground">The next {paying?.recurrence} bill will be created automatically.</p>}
          <DialogFooter><Button onClick={markPaid}>Confirm paid</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AddBill({ onDone }: { onDone: () => void }) {
  const { ctx } = useHousehold();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [due, setDue] = useState(todayISO());
  const [rec, setRec] = useState("none");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("bills").insert({ household_id: ctx!.household!.id, name: name.trim(), amount: Number(amount), due_date: due, recurrence: rec });
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Bill added");
    setName(""); setAmount(""); setRec("none"); setOpen(false); onDone();
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="accent"><Plus /> Add bill</Button></DialogTrigger>
      <DialogContent className="rounded-2xl">
        <DialogHeader><DialogTitle>New bill</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="bn">Bill</Label><Input id="bn" value={name} onChange={(e) => setName(e.target.value)} placeholder="Electricity" required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="ba">Amount (£)</Label><Input id="ba" type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} required /></div>
            <div className="space-y-1.5"><Label htmlFor="bd">Due date</Label><Input id="bd" type="date" value={due} onChange={(e) => setDue(e.target.value)} required /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="br">Repeats</Label>
            <NativeSelect id="br" value={rec} onChange={(e) => setRec(e.target.value)}>
              <option value="none">Doesn't repeat</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option>
            </NativeSelect>
          </div>
          <Button className="w-full">Save bill</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
