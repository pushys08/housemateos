
DROP POLICY "expenses insert" ON public.expenses;
DROP POLICY "expenses update" ON public.expenses;
DROP POLICY "expenses delete" ON public.expenses;
CREATE POLICY "expenses delete creator or payer" ON public.expenses FOR DELETE TO authenticated
USING (household_id IN (SELECT public.user_household_ids()) AND (created_by = (select auth.uid()) OR paid_by = (select auth.uid())));
REVOKE INSERT, UPDATE ON public.expenses FROM authenticated;

DROP POLICY "expense_splits insert" ON public.expense_splits;
DROP POLICY "expense_splits delete" ON public.expense_splits;
DROP POLICY "expense_splits update" ON public.expense_splits;
REVOKE INSERT, DELETE, UPDATE ON public.expense_splits FROM authenticated;
GRANT UPDATE (settled, settled_at) ON public.expense_splits TO authenticated;
CREATE POLICY "expense_splits settle by debtor or payer" ON public.expense_splits FOR UPDATE TO authenticated
USING (household_id IN (SELECT public.user_household_ids()) AND (user_id = (select auth.uid()) OR expense_id IN (SELECT id FROM public.expenses WHERE paid_by = (select auth.uid()))))
WITH CHECK (household_id IN (SELECT public.user_household_ids()));

CREATE OR REPLACE FUNCTION public.enforce_household_row()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_TABLE_NAME = 'chores' THEN
    IF TG_OP = 'INSERT' AND auth.uid() IS NOT NULL THEN NEW.created_by := auth.uid(); END IF;
    IF NEW.assigned_to IS NOT NULL AND NOT EXISTS (SELECT 1 FROM household_members WHERE household_id = NEW.household_id AND user_id = NEW.assigned_to) THEN
      RAISE EXCEPTION 'Chores can only be assigned to housemates';
    END IF;
    IF TG_OP = 'UPDATE' THEN NEW.household_id := OLD.household_id; NEW.created_by := OLD.created_by; END IF;
  ELSIF TG_TABLE_NAME = 'bills' THEN
    IF TG_OP = 'INSERT' AND auth.uid() IS NOT NULL THEN NEW.created_by := auth.uid(); END IF;
    IF TG_OP = 'UPDATE' THEN NEW.household_id := OLD.household_id; NEW.created_by := OLD.created_by; END IF;
  ELSIF TG_TABLE_NAME = 'shopping_items' THEN
    IF TG_OP = 'INSERT' AND auth.uid() IS NOT NULL THEN NEW.added_by := auth.uid(); END IF;
    IF TG_OP = 'UPDATE' THEN NEW.household_id := OLD.household_id; NEW.added_by := OLD.added_by; END IF;
    IF NEW.purchased AND auth.uid() IS NOT NULL AND (TG_OP = 'INSERT' OR NOT OLD.purchased) THEN NEW.purchased_by := auth.uid(); END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.enforce_household_row() FROM public, anon, authenticated;
CREATE TRIGGER chores_enforce BEFORE INSERT OR UPDATE ON public.chores FOR EACH ROW EXECUTE FUNCTION public.enforce_household_row();
CREATE TRIGGER bills_enforce BEFORE INSERT OR UPDATE ON public.bills FOR EACH ROW EXECUTE FUNCTION public.enforce_household_row();
CREATE TRIGGER shopping_enforce BEFORE INSERT OR UPDATE ON public.shopping_items FOR EACH ROW EXECUTE FUNCTION public.enforce_household_row();

REVOKE EXECUTE ON FUNCTION public.member_name(uuid) FROM authenticated;

CREATE INDEX IF NOT EXISTS chores_assigned_to_idx ON public.chores (assigned_to);
CREATE INDEX IF NOT EXISTS expense_splits_user_id_idx ON public.expense_splits (user_id);
CREATE INDEX IF NOT EXISTS expenses_paid_by_idx ON public.expenses (paid_by);
CREATE INDEX IF NOT EXISTS notifications_household_id_idx ON public.notifications (household_id);
