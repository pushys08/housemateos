import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Bell, Home, Receipt, CalendarClock, ListChecks, ShoppingBasket, Users, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useHousehold } from "@/lib/household";
import { useNotifications } from "@/lib/queries";
import { Avatar } from "./Avatar";

const nav = [
  { to: "/dashboard", label: "Home", icon: Home },
  { to: "/expenses", label: "Expenses", icon: Receipt },
  { to: "/bills", label: "Bills", icon: CalendarClock },
  { to: "/chores", label: "Chores", icon: ListChecks },
  { to: "/shopping", label: "Shopping", icon: ShoppingBasket },
  { to: "/household", label: "Household", icon: Users },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { ctx } = useHousehold();
  const { data: notes } = useNotifications();
  const unread = notes?.filter((n) => !n.read).length ?? 0;
  const loc = useLocation();
  const qc = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-sidebar p-5 text-sidebar-foreground md:flex">
        <Link to="/dashboard" className="px-2 font-display text-xl font-semibold text-sidebar-accent-foreground">Housemate<span className="text-sidebar-primary">OS</span></Link>
        <p className="mt-1 truncate px-2 text-xs text-sidebar-foreground/70">{ctx?.household?.name}</p>
        <nav className="mt-8 space-y-1">
          {nav.map((n) => {
            const active = loc.pathname.startsWith(n.to);
            return (
              <Link key={n.to} to={n.to} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${active ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "hover:bg-sidebar-accent/60"}`}>
                <n.icon className={`h-4 w-4 ${active ? "text-sidebar-primary" : ""}`} />{n.label}
              </Link>
            );
          })}
          <Link to="/notifications" className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${loc.pathname === "/notifications" ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "hover:bg-sidebar-accent/60"}`}>
            <Bell className="h-4 w-4" />Notifications
            {unread > 0 && <span className="ml-auto rounded-full bg-sidebar-primary px-2 text-xs font-semibold text-sidebar-primary-foreground">{unread}</span>}
          </Link>
        </nav>
        <div className="mt-auto flex items-center gap-3 rounded-xl p-2">
          <Link to="/profile" className="flex min-w-0 flex-1 items-center gap-3">
            <Avatar name={ctx?.profile?.display_name ?? "?"} color={ctx?.profile?.avatar_color} size="sm" />
            <span className="truncate text-sm">{ctx?.profile?.display_name}</span>
          </Link>
          <button onClick={signOut} aria-label="Sign out" className="rounded-lg p-2 hover:bg-sidebar-accent"><LogOut className="h-4 w-4" /></button>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/90 px-4 py-3 backdrop-blur md:hidden">
        <Link to="/dashboard" className="font-display text-lg font-semibold">Housemate<span className="text-success">OS</span></Link>
        <div className="flex items-center gap-1">
          <Link to="/notifications" className="relative rounded-xl p-2" aria-label="Notifications">
            <Bell className="h-5 w-5" />
            {unread > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-success" />}
          </Link>
          <Link to="/profile" aria-label="Profile"><Avatar name={ctx?.profile?.display_name ?? "?"} color={ctx?.profile?.avatar_color} size="sm" /></Link>
          <button onClick={signOut} aria-label="Sign out" className="rounded-xl p-2"><LogOut className="h-4 w-4" /></button>
        </div>
      </header>

      <main className="flex-1 px-4 pb-28 pt-6 md:px-10 md:pb-12 md:pt-10">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>

      <nav className="fixed inset-x-3 bottom-3 z-30 grid grid-cols-6 rounded-2xl bg-sidebar p-1.5 text-sidebar-foreground shadow-lg md:hidden">
        {nav.map((n) => {
          const active = loc.pathname.startsWith(n.to);
          return (
            <Link key={n.to} to={n.to} className={`flex flex-col items-center gap-0.5 rounded-xl py-2 text-[10px] ${active ? "bg-sidebar-accent text-sidebar-primary" : ""}`}>
              <n.icon className="h-5 w-5" />{n.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-3xl font-medium md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">{children}</div>;
}
