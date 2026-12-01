import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold, useInvalidate } from "@/lib/household";
import { useShopping } from "@/lib/queries";
import { PageHeader, Empty } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/shopping")({
  head: pageHead("Shopping list", "The household's shared shopping list."),
  component: ShoppingPage,
});

function ShoppingPage() {
  const { ctx, nameOf } = useHousehold();
  const { data: items, isLoading } = useShopping();
  const invalidate = useInvalidate();
  const [name, setName] = useState("");
  const [qty, setQty] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const { error } = await supabase.from("shopping_items").insert({ household_id: ctx!.household!.id, name: name.trim(), quantity: qty.trim() || null });
    if (error) { toast.error(errMsg(error)); return; }
    setName(""); setQty(""); invalidate();
  }
  async function toggle(id: string, purchased: boolean) {
    const { error } = await supabase.from("shopping_items").update({ purchased, purchased_by: purchased ? ctx!.user.id : null }).eq("id", id);
    if (error) { toast.error(errMsg(error)); return; }
    invalidate();
  }
  async function remove(id: string) {
    const { error } = await supabase.from("shopping_items").delete().eq("id", id);
    if (error) { toast.error(errMsg(error)); return; }
    invalidate();
  }
  async function clearBought() {
    const { error } = await supabase.from("shopping_items").delete().eq("household_id", ctx!.household!.id).eq("purchased", true);
    if (error) { toast.error(errMsg(error)); return; }
    invalidate();
  }

  const todo = (items ?? []).filter((i) => !i.purchased);
  const bought = (items ?? []).filter((i) => i.purchased);

  return (
    <div className="max-w-2xl">
      <PageHeader title="Shopping list" subtitle={`${todo.length} to buy`} />
      <form onSubmit={add} className="card-surface mb-6 flex gap-2 p-2">
        <Input aria-label="Item" value={name} onChange={(e) => setName(e.target.value)} placeholder="Add an item… e.g. Oat milk" className="border-0 shadow-none focus-visible:ring-0" />
        <Input aria-label="Quantity" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className="w-20 border-0 bg-secondary shadow-none" />
        <Button variant="accent" type="submit"><Plus /> Add</Button>
      </form>
      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : todo.length === 0 ? <Empty>The list is empty.</Empty> : (
        <ul className="card-surface divide-y divide-border">
          {todo.map((i) => (
            <li key={i.id} className="flex items-center gap-3 px-4 py-3">
              <Checkbox aria-label={`Bought ${i.name}`} checked={false} onCheckedChange={() => toggle(i.id, true)} className="h-5 w-5" />
              <div className="flex-1"><p className="text-sm font-medium">{i.name}{i.quantity && <span className="ml-2 text-muted-foreground">× {i.quantity}</span>}</p><p className="text-xs text-muted-foreground">Added by {nameOf(i.added_by)}</p></div>
              <button onClick={() => remove(i.id)} aria-label={`Remove ${i.name}`} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      {bought.length > 0 && (
        <>
          <div className="mb-2 mt-8 flex items-center justify-between"><h2 className="font-semibold">Bought</h2><Button size="sm" variant="ghost" onClick={clearBought}>Clear bought</Button></div>
          <ul className="space-y-1">
            {bought.map((i) => (
              <li key={i.id} className="flex items-center gap-3 rounded-xl px-4 py-2">
                <Checkbox aria-label={`Unmark ${i.name}`} checked onCheckedChange={() => toggle(i.id, false)} />
                <span className="flex-1 text-sm text-muted-foreground line-through">{i.name}</span>
                <span className="text-xs text-muted-foreground">{nameOf(i.purchased_by)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
