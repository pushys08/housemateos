import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useHousehold } from "@/lib/household";
import { useActivities, useBills, useChores, useExpenses } from "@/lib/queries";
import { gbp, pairwise } from "@/lib/split";
import { relDay, daysUntil, timeAgo } from "@/lib/dates";
import { Avatar } from "@/components/Avatar";
import { Empty } from "@/components/AppShell";
import { pageHead } from "@/lib/seo";
import type { ReactNode } from "react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: pageHead("Dashboard", "Your household at a glance."),
  component: Dashboard,
});

function Card({ title, to, children }: { title: string; to: "/expenses" | "/bills" | "/chores" | "/household"; children: ReactNode }) {
  return (
    <section className="card-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        <Link to={to} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">View all <ArrowRight className="h-3 w-3" /></Link>
      </div>
      {children}
    </section>
  );
}

function Dashboard() {
  const { ctx, nameOf } = useHousehold();
  const me = ctx!.user.id;
  const { data: expenses } = useExpenses();
  const { data: bills } = useBills();
  const { data: chores } = useChores();
  const { data: acts } = useActivities(12);
  if (!ctx?.household) return null;

  const splits = (expenses ?? []).flatMap((e) => e.expense_splits.map((s) => ({ ...s, payer: e.paid_by })));
  const pw = pairwise(me, splits);
  const iOwe = Object.values(pw).filter((v) => v > 0).reduce((a, b) => a + b, 0) || 0;
  const owedToMe = 0 - Object.values(pw).filter((v) => v < 0).reduce((a, b) => a + b, 0) || 0;
  const upcoming = (bills ?? []).filter((b) => !b.paid).slice(0, 4);
  const openChores = (chores ?? []).filter((c) => !c.completed);
  const myChores = openChores.filter((c) => c.assigned_to === me);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-hero p-6 text-primary-foreground md:p-8">
        <p className="text-sm text-sidebar-foreground">{ctx!.household!.name}</p>
        <h1 className="mt-1 font-display text-3xl font-medium md:text-4xl">Hi {ctx!.profile?.display_name?.split(" ")[0]} 👋</h1>
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="You owe" value={gbp(iOwe)} />
          <Stat label="You're owed" value={gbp(Math.abs(owedToMe))} accent />
          <Stat label="Bills unpaid" value={String((bills ?? []).filter((b) => !b.paid).length)} />
          <Stat label="Your chores" value={String(myChores.length)} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Balances" to="/expenses">
          {Object.keys(pw).length === 0 ? <Empty>All square — nobody owes anything.</Empty> : (
            <ul className="space-y-3">
              {Object.entries(pw).map(([uid, v]) => (
                <li key={uid} className="flex items-center gap-3">
                  <Avatar name={nameOf(uid)} color={ctx!.members.find((m) => m.user_id === uid)?.avatar_color} size="sm" />
                  <span className="flex-1 text-sm">{v > 0 ? <>You owe <b>{nameOf(uid)}</b></> : <><b>{nameOf(uid)}</b> owes you</>}</span>
                  <span className={`font-semibold tabular-nums ${v > 0 ? "text-destructive" : "text-success"}`}>{gbp(Math.abs(v))}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Upcoming bills" to="/bills">
          {upcoming.length === 0 ? <Empty>No unpaid bills.</Empty> : (
            <ul className="divide-y divide-border">
              {upcoming.map((b) => (
                <li key={b.id} className="flex items-center justify-between py-2.5">
                  <div><p className="text-sm font-medium">{b.name}</p><p className={`text-xs ${daysUntil(b.due_date) < 0 ? "text-destructive" : daysUntil(b.due_date) <= 3 ? "text-warning" : "text-muted-foreground"}`}>{relDay(b.due_date)}</p></div>
                  <span className="font-semibold tabular-nums">{gbp(Number(b.amount))}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Unfinished chores" to="/chores">
          {openChores.length === 0 ? <Empty>Every chore is done. Nice.</Empty> : (
            <ul className="divide-y divide-border">
              {openChores.slice(0, 5).map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0"><p className="truncate text-sm font-medium">{c.title}</p><p className={`text-xs ${c.due_date && daysUntil(c.due_date) < 0 ? "text-destructive" : "text-muted-foreground"}`}>{relDay(c.due_date)}</p></div>
                  <span className="shrink-0 rounded-full bg-secondary px-2.5 py-1 text-xs">{c.assigned_to ? nameOf(c.assigned_to) : "Unassigned"}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Housemates" to="/household">
          <ul className="flex flex-wrap gap-4">
            {ctx!.members.map((m) => (
              <li key={m.user_id} className="flex items-center gap-2">
                <Avatar name={m.display_name} color={m.avatar_color} />
                <div><p className="text-sm font-medium">{m.display_name}{m.user_id === me && " (you)"}</p><p className="text-xs capitalize text-muted-foreground">{m.role}</p></div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <section className="card-surface p-5">
        <h2 className="mb-4 font-semibold">Recent activity</h2>
        {(acts ?? []).length === 0 ? <Empty>Nothing yet.</Empty> : (
          <ul className="space-y-3">
            {acts!.map((a) => (
              <li key={a.id} className="flex items-start gap-3 text-sm">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-success" />
                <span className="flex-1">{a.message}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(a.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-2xl bg-sidebar-accent/70 p-4">
      <p className="text-xs text-sidebar-foreground">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${accent ? "text-sidebar-primary" : ""}`}>{value}</p>
    </div>
  );
}
