import { createFileRoute, Outlet, redirect, useLocation, Navigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { useHousehold } from "@/lib/household";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: Layout,
});

function Layout() {
  const { ctx, isLoading } = useHousehold();
  const loc = useLocation();
  if (isLoading || !ctx) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Loading your house…</div>;
  }
  const onboarding = loc.pathname === "/onboarding";
  if (!ctx.household && !onboarding) return <Navigate to="/onboarding" replace />;
  if (ctx.household && onboarding) return <Navigate to="/dashboard" replace />;
  if (onboarding) return <Outlet />;
  return <AppShell><Outlet /></AppShell>;
}
