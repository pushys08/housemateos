import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { AlertTriangle, Bell, CalendarClock, ListChecks, Receipt, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold, useInvalidate } from "@/lib/household";
import { useBills, useChores, useNotifications } from "@/lib/queries";
import { daysUntil, relDay, timeAgo } from "@/lib/dates";
import { gbp } from "@/lib/split";
import { PageHeader, Empty } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: pageHead("Notifications", "Bills due soon, assigned chores and household updates."),
  component: NotificationsPage,
});

const ICONS: Record<string, typeof Bell> = { bill: CalendarClock, chore: ListChecks, expense: Receipt, settle: Receipt, household: Users };

function NotificationsPage() {
  const { ctx } = useHousehold();
  const { data: notes } = useNotifications();
  const { data: bills } = useBills();
  const { data: chores } = useChores();
  const invalidate = useInvalidate();

  const dueBills = (bills ?? []).filter((b) => !b.paid && daysUntil(b.due_date) <= 3);
  const dueChores = (chores ?? []).filter((c) => !c.completed && c.assigned_to === ctx!.user.id && c.due_date && daysUntil(c.due_date) <= 1);

  async function markAll() {
    const { error } = await supabase.from("notifications").update({ read: true }).eq("user_id", ctx!.user.id).eq("read", false);
    if (error) { toast.error(errMsg(error)); return; }
    invalidate();
  }
  async function markOne(id: string) {
    await supabase.from("notifications").update({ read: true }).eq("id", id);
    invalidate();
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Notifications" action={<Button variant="outline" size="sm" onClick={markAll}>Mark all read</Button>} />
      {(dueBills.length > 0 || dueChores.length > 0) && (
        <section className="mb-6 rounded-2xl bg-warning-soft p-5">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4 text-warning" /> Due soon</h2>
          <ul className="space-y-2 text-sm">
            {dueBills.map((b) => <li key={b.id}><Link to="/bills" className="hover:underline"><b>{b.name}</b> ({gbp(Number(b.amount))}) — {relDay(b.due_date)}</Link></li>)}
            {dueChores.map((c) => <li key={c.id}><Link to="/chores" className="hover:underline">Your chore <b>{c.title}</b> — {relDay(c.due_date)}</Link></li>)}
          </ul>
        </section>
      )}
      {(notes ?? []).length === 0 ? <Empty>No notifications yet.</Empty> : (
        <ul className="card-surface divide-y divide-border">
          {notes!.map((n) => {
            const Icon = ICONS[n.kind] ?? Bell;
            return (
              <li key={n.id} className={`flex items-start gap-3 px-5 py-4 ${n.read ? "opacity-60" : ""}`}>
                <span className="mt-0.5 rounded-lg bg-secondary p-2"><Icon className="h-4 w-4" /></span>
                <div className="flex-1"><p className="text-sm">{n.message}</p><p className="text-xs text-muted-foreground">{timeAgo(n.created_at)}</p></div>
                {!n.read && <button onClick={() => markOne(n.id)} className="text-xs text-muted-foreground hover:text-foreground">Mark read</button>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
