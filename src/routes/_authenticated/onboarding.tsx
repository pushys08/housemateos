import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Home, KeyRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { pageHead } from "@/lib/seo";
import { errMsg } from "@/lib/household";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: pageHead("Set up your household", "Create a household or join one with an invite code."),
  component: Onboarding,
});

function Onboarding() {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();

  async function run(fn: () => Promise<{ error: unknown }>) {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    await qc.invalidateQueries();
    navigate({ to: "/dashboard" });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-3xl">
        <div className="mb-6 flex justify-end">
          <Button variant="ghost" size="sm" onClick={async () => { await qc.cancelQueries(); qc.clear(); await supabase.auth.signOut(); navigate({ to: "/auth", replace: true }); }}>Sign out</Button>
        </div>
        <h1 className="font-display text-4xl font-medium">Let's set up your house</h1>
        <p className="mt-2 text-muted-foreground">Start a new household, or join your housemates with their invite code.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <form className="card-surface space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); run(async () => supabase.rpc("create_household", { _name: name })); }}>
            <Home className="h-6 w-6 text-success" />
            <h2 className="text-lg font-semibold">Create a household</h2>
            <div className="space-y-1.5"><Label htmlFor="hn">Household name</Label><Input id="hn" value={name} onChange={(e) => setName(e.target.value)} placeholder="14 Elm Road" required /></div>
            <Button className="w-full" disabled={busy}>Create household</Button>
          </form>
          <form className="card-surface space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); run(async () => supabase.rpc("join_household", { _code: code })); }}>
            <KeyRound className="h-6 w-6 text-success" />
            <h2 className="text-lg font-semibold">Join with a code</h2>
            <div className="space-y-1.5"><Label htmlFor="ic">Invite code</Label><Input id="ic" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="A1B2C3" maxLength={6} className="font-mono tracking-widest" required /></div>
            <Button variant="accent" className="w-full" disabled={busy}>Join household</Button>
          </form>
        </div>
      </div>
    </div>
  );
}
