import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Member {
  user_id: string;
  role: string;
  joined_at: string;
  display_name: string;
  avatar_color: string;
  bio: string | null;
}

export async function fetchContext() {
  const { data: u } = await supabase.auth.getUser();
  const user = u.user;
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  const { data: mem } = await supabase.from("household_members").select("household_id, role").eq("user_id", user.id).maybeSingle();
  if (!mem) return { user, profile, household: null, members: [] as Member[], role: null };
  const { data: household } = await supabase.from("households").select("*").eq("id", mem.household_id).single();
  const { data: ms } = await supabase
    .from("household_members")
    .select("user_id, role, joined_at, profiles(display_name, avatar_color, bio)")
    .eq("household_id", mem.household_id)
    .order("joined_at");
  const members: Member[] = (ms ?? []).map((m) => ({
    user_id: m.user_id,
    role: m.role,
    joined_at: m.joined_at,
    display_name: m.profiles?.display_name ?? "Housemate",
    avatar_color: m.profiles?.avatar_color ?? "green",
    bio: m.profiles?.bio ?? null,
  }));
  return { user, profile, household, members, role: mem.role };
}

export const contextQuery = queryOptions({ queryKey: ["ctx"], queryFn: fetchContext });

export function useHousehold() {
  const q = useQuery(contextQuery);
  const ctx = q.data;
  const nameOf = (id: string | null | undefined) =>
    ctx?.members.find((m) => m.user_id === id)?.display_name ?? "Someone";
  return { ...q, ctx, nameOf };
}

export function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export function errMsg(e: unknown) {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: string }).message);
  return "Something went wrong";
}
