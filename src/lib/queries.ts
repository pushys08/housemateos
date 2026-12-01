import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useHousehold } from "./household";

function useHid() {
  const { ctx } = useHousehold();
  return ctx?.household?.id;
}

export function useExpenses() {
  const hid = useHid();
  return useQuery({
    queryKey: ["expenses", hid],
    enabled: !!hid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("expenses")
        .select("*, expense_splits(id, user_id, amount, settled)")
        .eq("household_id", hid!)
        .order("expense_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });
}

export function useBills() {
  const hid = useHid();
  return useQuery({
    queryKey: ["bills", hid],
    enabled: !!hid,
    queryFn: async () => {
      const { data, error } = await supabase.from("bills").select("*").eq("household_id", hid!).order("due_date").limit(300);
      if (error) throw error;
      return data;
    },
  });
}

export function useChores() {
  const hid = useHid();
  return useQuery({
    queryKey: ["chores", hid],
    enabled: !!hid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chores").select("*").eq("household_id", hid!)
        .order("completed").order("due_date", { ascending: true, nullsFirst: false }).limit(300);
      if (error) throw error;
      return data;
    },
  });
}

export function useShopping() {
  const hid = useHid();
  return useQuery({
    queryKey: ["shopping", hid],
    enabled: !!hid,
    queryFn: async () => {
      const { data, error } = await supabase.from("shopping_items").select("*").eq("household_id", hid!)
        .order("purchased").order("created_at", { ascending: false }).limit(300);
      if (error) throw error;
      return data;
    },
  });
}

export function useActivities(limit = 15) {
  const hid = useHid();
  return useQuery({
    queryKey: ["activities", hid, limit],
    enabled: !!hid,
    queryFn: async () => {
      const { data, error } = await supabase.from("activities").select("*").eq("household_id", hid!)
        .order("created_at", { ascending: false }).limit(limit);
      if (error) throw error;
      return data;
    },
  });
}

export function useNotifications() {
  const { ctx } = useHousehold();
  const uid = ctx?.user.id;
  return useQuery({
    queryKey: ["notifications", uid],
    enabled: !!uid,
    refetchInterval: 30000,
    queryFn: async () => {
      const { data, error } = await supabase.from("notifications").select("*").eq("user_id", uid!)
        .order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    },
  });
}
