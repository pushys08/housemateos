import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Copy, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold, useInvalidate } from "@/lib/household";
import { PageHeader } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/household")({
  head: pageHead("Household", "Housemates, invite code and household settings."),
  component: HouseholdPage,
});

function HouseholdPage() {
  const { ctx } = useHousehold();
  const invalidate = useInvalidate();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const h = ctx?.household;
  const [name, setName] = useState(h?.name ?? "");

  async function rename(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("households").update({ name: name.trim() }).eq("id", h!.id);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Household renamed");
    invalidate();
  }
  async function newCode() {
    const { error } = await supabase.rpc("regenerate_invite_code");
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("New invite code created");
    invalidate();
  }
  async function leave() {
    if (!confirm("Leave this household? You'll lose access to its data.")) return;
    const { error } = await supabase.from("household_members").delete().eq("user_id", ctx!.user.id);
    if (error) { toast.error(errMsg(error)); return; }
    await qc.invalidateQueries();
    navigate({ to: "/onboarding" });
  }

  if (!h) return null;
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Household" subtitle={`${ctx!.members.length} housemate${ctx!.members.length === 1 ? "" : "s"}`} />
      <section className="rounded-3xl bg-hero p-6 text-primary-foreground">
        <p className="text-sm text-sidebar-foreground">Invite code — share it with your housemates</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="font-mono text-4xl font-semibold tracking-[0.3em] text-sidebar-primary">{h.invite_code}</span>
          <Button variant="accent" size="sm" onClick={() => { navigator.clipboard.writeText(h.invite_code); toast.success("Code copied"); }}><Copy /> Copy</Button>
          <Button variant="ghost" size="sm" className="hover:bg-sidebar-accent hover:text-primary-foreground" onClick={newCode}><RefreshCw /> New code</Button>
        </div>
      </section>
      <section className="card-surface p-5">
        <h2 className="mb-4 font-semibold">Housemates</h2>
        <ul className="divide-y divide-border">
          {ctx!.members.map((m) => (
            <li key={m.user_id} className="flex items-center gap-3 py-3">
              <Avatar name={m.display_name} color={m.avatar_color} />
              <div className="flex-1"><p className="font-medium">{m.display_name}{m.user_id === ctx!.user.id && " (you)"}</p>
                <p className="text-xs text-muted-foreground">{m.bio || `Joined ${new Date(m.joined_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}`}</p></div>
              <span className="rounded-full bg-secondary px-2.5 py-1 text-xs capitalize">{m.role}</span>
            </li>
          ))}
        </ul>
      </section>
      <form onSubmit={rename} className="card-surface flex flex-wrap items-end gap-3 p-5">
        <div className="flex-1 space-y-1.5"><label htmlFor="hn" className="text-sm font-medium">Household name</label><Input id="hn" value={name} onChange={(e) => setName(e.target.value)} required /></div>
        <Button type="submit">Save</Button>
      </form>
      <Button variant="ghost" className="text-destructive" onClick={leave}>Leave household</Button>
    </div>
  );
}
