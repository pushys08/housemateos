import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Repeat, RotateCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold, useInvalidate } from "@/lib/household";
import { useChores } from "@/lib/queries";
import { daysUntil, relDay, todayISO } from "@/lib/dates";
import { PageHeader, Empty } from "@/components/AppShell";
import { NativeSelect } from "@/components/Field";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/chores")({
  head: pageHead("Chores", "Assign, schedule and rotate household chores."),
  component: ChoresPage,
});

function ChoresPage() {
  const { ctx, nameOf } = useHousehold();
  const me = ctx!.user.id;
  const { data: chores, isLoading } = useChores();
  const invalidate = useInvalidate();
  const [view, setView] = useState<"open" | "mine" | "done">("open");

  const list = (chores ?? []).filter((c) => view === "done" ? c.completed : !c.completed && (view === "open" || c.assigned_to === me));
  const doneCount = (uid: string) => (chores ?? []).filter((c) => c.completed && c.completed_by === uid).length;

  async function complete(id: string) {
    const { data, error } = await supabase.rpc("complete_chore", { _chore: id });
    if (error) { toast.error(errMsg(error)); return; }
    toast.success(data ? "Done! Next one scheduled." : "Chore done");
    invalidate();
  }
  async function reopen(id: string) {
    const { error } = await supabase.from("chores").update({ completed: false, completed_at: null, completed_by: null }).eq("id", id);
    if (error) { toast.error(errMsg(error)); return; }
    invalidate();
  }
  async function reassign(id: string, uid: string) {
    const { error } = await supabase.from("chores").update({ assigned_to: uid || null }).eq("id", id);
    if (error) { toast.error(errMsg(error)); return; }
    invalidate();
  }
  async function remove(id: string) {
    if (!confirm("Delete this chore?")) return;
    const { error } = await supabase.from("chores").delete().eq("id", id);
    if (error) { toast.error(errMsg(error)); return; }
    invalidate();
  }

  return (
    <div>
      <PageHeader title="Chores" subtitle="Recurring chores rotate to the next housemate when completed." action={<AddChore onDone={invalidate} />} />
      <div className="mb-5 flex gap-2 overflow-x-auto">
        {ctx!.members.map((m) => (
          <div key={m.user_id} className="card-surface flex shrink-0 items-center gap-2 px-3 py-2">
            <Avatar name={m.display_name} color={m.avatar_color} size="sm" />
            <span className="text-sm">{m.display_name.split(" ")[0]}</span>
            <span className="rounded-full bg-success-soft px-2 text-xs font-semibold">{doneCount(m.user_id)} done</span>
          </div>
        ))}
      </div>
      <Tabs value={view} onValueChange={(v) => setView(v as typeof view)} className="mb-4">
        <TabsList><TabsTrigger value="open">To do</TabsTrigger><TabsTrigger value="mine">Mine</TabsTrigger><TabsTrigger value="done">Done</TabsTrigger></TabsList>
      </Tabs>
      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : list.length === 0 ? <Empty>{view === "done" ? "Nothing completed yet." : "No chores to do."}</Empty> : (
        <ul className="space-y-2">
          {list.map((c) => (
            <li key={c.id} className="card-surface flex flex-wrap items-center gap-3 p-4">
              <Checkbox aria-label={`Complete ${c.title}`} checked={c.completed} onCheckedChange={() => (c.completed ? reopen(c.id) : complete(c.id))} className="h-5 w-5" />
              <div className="min-w-0 flex-1">
                <p className={`font-medium ${c.completed ? "text-muted-foreground line-through" : ""}`}>{c.title}</p>
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className={!c.completed && c.due_date && daysUntil(c.due_date) < 0 ? "text-destructive" : ""}>{c.completed ? `Done by ${nameOf(c.completed_by)}` : relDay(c.due_date)}</span>
                  {c.recurrence !== "none" && <span className="flex items-center gap-1"><Repeat className="h-3 w-3" />{c.recurrence}</span>}
                  {c.rotate && <span className="flex items-center gap-1"><RotateCw className="h-3 w-3" />rotates</span>}
                </p>
              </div>
              {!c.completed && (
                <NativeSelect aria-label="Assigned to" className="w-auto" value={c.assigned_to ?? ""} onChange={(e) => reassign(c.id, e.target.value)}>
                  <option value="">Unassigned</option>
                  {ctx!.members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}
                </NativeSelect>
              )}
              <button onClick={() => remove(c.id)} aria-label="Delete chore" className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AddChore({ onDone }: { onDone: () => void }) {
  const { ctx } = useHousehold();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [assignee, setAssignee] = useState(ctx!.user.id);
  const [due, setDue] = useState(todayISO());
  const [rec, setRec] = useState("none");
  const [rotate, setRotate] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("chores").insert({
      household_id: ctx!.household!.id, title: title.trim(), assigned_to: assignee || null, due_date: due || null, recurrence: rec, rotate: rec !== "none" && rotate,
    });
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Chore added");
    setTitle(""); setRec("none"); setRotate(false); setOpen(false); onDone();
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="accent"><Plus /> Add chore</Button></DialogTrigger>
      <DialogContent className="rounded-2xl">
        <DialogHeader><DialogTitle>New chore</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="ct">Task</Label><Input id="ct" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Take the bins out" required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="ca">Assign to</Label>
              <NativeSelect id="ca" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
                <option value="">Unassigned</option>
                {ctx!.members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}
              </NativeSelect>
            </div>
            <div className="space-y-1.5"><Label htmlFor="cd">Deadline</Label><Input id="cd" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="cr">Repeats</Label>
            <NativeSelect id="cr" value={rec} onChange={(e) => setRec(e.target.value)}>
              <option value="none">Doesn't repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="fortnightly">Fortnightly</option><option value="monthly">Monthly</option>
            </NativeSelect>
          </div>
          {rec !== "none" && (
            <label className="flex items-center justify-between rounded-xl bg-secondary p-3 text-sm">
              <span>Rotate between housemates<span className="block text-xs text-muted-foreground">Passes to the next person each time it's done</span></span>
              <Switch checked={rotate} onCheckedChange={setRotate} />
            </label>
          )}
          <Button className="w-full">Save chore</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
