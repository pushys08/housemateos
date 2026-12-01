import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold, useInvalidate } from "@/lib/household";
import { PageHeader } from "@/components/AppShell";
import { Avatar, AVATAR_COLORS } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/profile")({
  head: pageHead("Your profile", "Edit your name, bio and avatar colour."),
  component: ProfilePage,
});

function ProfilePage() {
  const { ctx } = useHousehold();
  const invalidate = useInvalidate();
  const p = ctx!.profile;
  const [name, setName] = useState(p?.display_name ?? "");
  const [bio, setBio] = useState(p?.bio ?? "");
  const [color, setColor] = useState(p?.avatar_color ?? "green");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { toast.error("Name can't be empty"); return; }
    const { error } = await supabase.from("profiles").update({ display_name: name.trim(), bio: bio.trim() || null, avatar_color: color }).eq("id", ctx!.user.id);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Profile saved");
    invalidate();
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="Your profile" subtitle={ctx!.user.email ?? ""} />
      <form onSubmit={save} className="card-surface space-y-5 p-6">
        <div className="flex items-center gap-4"><Avatar name={name || "?"} color={color} size="lg" />
          <div className="flex gap-2">
            {AVATAR_COLORS.map((c) => (
              <button type="button" key={c} aria-label={`${c} avatar`} onClick={() => setColor(c)} className={`rounded-full ${color === c ? "ring-2 ring-ring ring-offset-2" : ""}`}><Avatar name=" " color={c} size="sm" /></button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5"><Label htmlFor="pn">Display name</Label><Input id="pn" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="pb">Bio</Label><Textarea id="pb" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Room 2 · Third-year Chemistry" /></div>
        <Button type="submit">Save profile</Button>
      </form>
    </div>
  );
}
