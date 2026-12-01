
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Housemate',
  bio text,
  avatar_color text NOT NULL DEFAULT 'green',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  invite_code text NOT NULL UNIQUE DEFAULT upper(substr(md5(random()::text), 1, 6)),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.households TO authenticated;
GRANT ALL ON public.households TO service_role;
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.household_members (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member',
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, user_id)
);
GRANT SELECT, DELETE ON public.household_members TO authenticated;
GRANT ALL ON public.household_members TO service_role;
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.user_household_ids()
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT household_id FROM public.household_members WHERE user_id = auth.uid()
$$;
REVOKE EXECUTE ON FUNCTION public.user_household_ids() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.user_household_ids() TO authenticated, service_role;

CREATE POLICY "profiles read self and housemates" ON public.profiles FOR SELECT TO authenticated
USING (id = (select auth.uid()) OR id IN (SELECT user_id FROM public.household_members WHERE household_id IN (SELECT public.user_household_ids())));
CREATE POLICY "profiles insert self" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "profiles update self" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE POLICY "households read members" ON public.households FOR SELECT TO authenticated USING (id IN (SELECT public.user_household_ids()));
CREATE POLICY "households update members" ON public.households FOR UPDATE TO authenticated USING (id IN (SELECT public.user_household_ids())) WITH CHECK (id IN (SELECT public.user_household_ids()));

CREATE POLICY "members read housemates" ON public.household_members FOR SELECT TO authenticated USING (household_id IN (SELECT public.user_household_ids()));
CREATE POLICY "members leave self" ON public.household_members FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- generic household tables
CREATE TABLE public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  description text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  paid_by uuid NOT NULL REFERENCES public.profiles(id),
  split_type text NOT NULL DEFAULT 'equal',
  expense_date date NOT NULL DEFAULT current_date,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.expenses (household_id, created_at DESC);

CREATE TABLE public.expense_splits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid NOT NULL REFERENCES public.expenses(id) ON DELETE CASCADE,
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  settled boolean NOT NULL DEFAULT false,
  settled_at timestamptz
);
CREATE INDEX ON public.expense_splits (household_id);
CREATE INDEX ON public.expense_splits (expense_id);

CREATE TABLE public.bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  name text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  due_date date NOT NULL,
  recurrence text NOT NULL DEFAULT 'none',
  paid boolean NOT NULL DEFAULT false,
  paid_at timestamptz,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.bills (household_id, due_date);

CREATE TABLE public.chores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  title text NOT NULL,
  notes text,
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  due_date date,
  recurrence text NOT NULL DEFAULT 'none',
  rotate boolean NOT NULL DEFAULT false,
  completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  completed_by uuid,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.chores (household_id, due_date);

CREATE TABLE public.shopping_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  name text NOT NULL,
  quantity text,
  added_by uuid NOT NULL DEFAULT auth.uid(),
  purchased boolean NOT NULL DEFAULT false,
  purchased_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.shopping_items (household_id, created_at DESC);

CREATE TABLE public.activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  actor_id uuid,
  kind text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.activities (household_id, created_at DESC);

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  household_id uuid REFERENCES public.households(id) ON DELETE CASCADE,
  kind text NOT NULL,
  message text NOT NULL,
  link text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.notifications (user_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses, public.expense_splits, public.bills, public.chores, public.shopping_items TO authenticated;
GRANT SELECT ON public.activities TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.expenses, public.expense_splits, public.bills, public.chores, public.shopping_items, public.activities, public.notifications TO service_role;

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_splits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['expenses','expense_splits','bills','chores','shopping_items'] LOOP
    EXECUTE format('CREATE POLICY "%1$s select" ON public.%1$I FOR SELECT TO authenticated USING (household_id IN (SELECT public.user_household_ids()))', t);
    EXECUTE format('CREATE POLICY "%1$s insert" ON public.%1$I FOR INSERT TO authenticated WITH CHECK (household_id IN (SELECT public.user_household_ids()))', t);
    EXECUTE format('CREATE POLICY "%1$s update" ON public.%1$I FOR UPDATE TO authenticated USING (household_id IN (SELECT public.user_household_ids())) WITH CHECK (household_id IN (SELECT public.user_household_ids()))', t);
    EXECUTE format('CREATE POLICY "%1$s delete" ON public.%1$I FOR DELETE TO authenticated USING (household_id IN (SELECT public.user_household_ids()))', t);
  END LOOP;
END $$;

CREATE POLICY "activities select" ON public.activities FOR SELECT TO authenticated USING (household_id IN (SELECT public.user_household_ids()));
CREATE POLICY "notifications select own" ON public.notifications FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "notifications update own" ON public.notifications FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "notifications delete own" ON public.notifications FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- signup profile
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NULLIF(NEW.raw_user_meta_data->>'display_name',''), NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1), 'Housemate'))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- helpers
CREATE OR REPLACE FUNCTION public.member_name(_uid uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT display_name FROM public.profiles WHERE id = _uid), 'Someone')
$$;
REVOKE EXECUTE ON FUNCTION public.member_name(uuid) FROM public, anon;

CREATE OR REPLACE FUNCTION public.log_activity(_hh uuid, _kind text, _msg text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.activities (household_id, actor_id, kind, message) VALUES (_hh, auth.uid(), _kind, _msg);
$$;
REVOKE EXECUTE ON FUNCTION public.log_activity(uuid, text, text) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_household(_hh uuid, _kind text, _msg text, _link text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications (user_id, household_id, kind, message, link)
  SELECT user_id, _hh, _kind, _msg, _link FROM public.household_members
  WHERE household_id = _hh AND user_id IS DISTINCT FROM auth.uid();
$$;
REVOKE EXECUTE ON FUNCTION public.notify_household(uuid, text, text, text) FROM public, anon, authenticated;

-- RPCs
CREATE OR REPLACE FUNCTION public.create_household(_name text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE hid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF EXISTS (SELECT 1 FROM household_members WHERE user_id = auth.uid()) THEN RAISE EXCEPTION 'You are already in a household'; END IF;
  IF length(trim(_name)) = 0 THEN RAISE EXCEPTION 'Name required'; END IF;
  INSERT INTO profiles (id) VALUES (auth.uid()) ON CONFLICT DO NOTHING;
  INSERT INTO households (name, created_by) VALUES (trim(_name), auth.uid()) RETURNING id INTO hid;
  INSERT INTO household_members (household_id, user_id, role) VALUES (hid, auth.uid(), 'owner');
  PERFORM log_activity(hid, 'household', member_name(auth.uid()) || ' created the household');
  RETURN hid;
END $$;

CREATE OR REPLACE FUNCTION public.join_household(_code text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE hid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF EXISTS (SELECT 1 FROM household_members WHERE user_id = auth.uid()) THEN RAISE EXCEPTION 'You are already in a household'; END IF;
  SELECT id INTO hid FROM households WHERE invite_code = upper(trim(_code));
  IF hid IS NULL THEN RAISE EXCEPTION 'Invalid invite code'; END IF;
  INSERT INTO profiles (id) VALUES (auth.uid()) ON CONFLICT DO NOTHING;
  INSERT INTO household_members (household_id, user_id) VALUES (hid, auth.uid());
  PERFORM log_activity(hid, 'household', member_name(auth.uid()) || ' joined the household');
  PERFORM notify_household(hid, 'household', member_name(auth.uid()) || ' joined your household', '/dashboard');
  RETURN hid;
END $$;

CREATE OR REPLACE FUNCTION public.regenerate_invite_code()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE hid uuid; c text;
BEGIN
  SELECT household_id INTO hid FROM household_members WHERE user_id = auth.uid();
  IF hid IS NULL THEN RAISE EXCEPTION 'No household'; END IF;
  c := upper(substr(md5(random()::text), 1, 6));
  UPDATE households SET invite_code = c WHERE id = hid;
  RETURN c;
END $$;

CREATE OR REPLACE FUNCTION public.create_expense(_description text, _amount numeric, _paid_by uuid, _split_type text, _date date, _splits jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE hid uuid; eid uuid; total numeric; s jsonb;
BEGIN
  SELECT household_id INTO hid FROM household_members WHERE user_id = auth.uid();
  IF hid IS NULL THEN RAISE EXCEPTION 'No household'; END IF;
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Amount must be positive'; END IF;
  IF NOT EXISTS (SELECT 1 FROM household_members WHERE household_id = hid AND user_id = _paid_by) THEN RAISE EXCEPTION 'Payer is not a housemate'; END IF;
  IF jsonb_array_length(_splits) = 0 THEN RAISE EXCEPTION 'Choose at least one housemate'; END IF;
  SELECT COALESCE(sum((x->>'amount')::numeric),0) INTO total FROM jsonb_array_elements(_splits) x;
  IF abs(total - _amount) > 0.01 THEN RAISE EXCEPTION 'Split amounts (%) must add up to %', total, _amount; END IF;
  INSERT INTO expenses (household_id, description, amount, paid_by, split_type, expense_date)
  VALUES (hid, trim(_description), round(_amount,2), _paid_by, _split_type, COALESCE(_date, current_date)) RETURNING id INTO eid;
  FOR s IN SELECT * FROM jsonb_array_elements(_splits) LOOP
    IF NOT EXISTS (SELECT 1 FROM household_members WHERE household_id = hid AND user_id = (s->>'user_id')::uuid) THEN RAISE EXCEPTION 'Split member is not a housemate'; END IF;
    INSERT INTO expense_splits (expense_id, household_id, user_id, amount, settled, settled_at)
    VALUES (eid, hid, (s->>'user_id')::uuid, round((s->>'amount')::numeric,2), (s->>'user_id')::uuid = _paid_by, CASE WHEN (s->>'user_id')::uuid = _paid_by THEN now() END);
  END LOOP;
  PERFORM log_activity(hid, 'expense', member_name(auth.uid()) || ' added expense "' || trim(_description) || '" (£' || to_char(_amount,'FM999999990.00') || ')');
  INSERT INTO notifications (user_id, household_id, kind, message, link)
  SELECT (x->>'user_id')::uuid, hid, 'expense', 'You owe £' || to_char((x->>'amount')::numeric,'FM999999990.00') || ' to ' || member_name(_paid_by) || ' for "' || trim(_description) || '"', '/expenses'
  FROM jsonb_array_elements(_splits) x WHERE (x->>'user_id')::uuid <> _paid_by AND (x->>'user_id')::uuid <> auth.uid() AND (x->>'amount')::numeric > 0;
  RETURN eid;
END $$;

CREATE OR REPLACE FUNCTION public.settle_up(_other uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE hid uuid; n integer;
BEGIN
  SELECT household_id INTO hid FROM household_members WHERE user_id = auth.uid();
  IF hid IS NULL THEN RAISE EXCEPTION 'No household'; END IF;
  UPDATE expense_splits s SET settled = true, settled_at = now()
  FROM expenses e WHERE s.expense_id = e.id AND s.household_id = hid AND s.settled = false
    AND ((s.user_id = auth.uid() AND e.paid_by = _other) OR (s.user_id = _other AND e.paid_by = auth.uid()));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n > 0 THEN
    PERFORM log_activity(hid, 'settle', member_name(auth.uid()) || ' settled up with ' || member_name(_other));
    INSERT INTO notifications (user_id, household_id, kind, message, link) VALUES (_other, hid, 'settle', member_name(auth.uid()) || ' settled up with you', '/expenses');
  END IF;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.complete_chore(_chore uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c chores; next_due date; next_user uuid; new_id uuid;
BEGIN
  SELECT * INTO c FROM chores WHERE id = _chore AND household_id IN (SELECT user_household_ids());
  IF c.id IS NULL THEN RAISE EXCEPTION 'Chore not found'; END IF;
  IF c.completed THEN RETURN NULL; END IF;
  UPDATE chores SET completed = true, completed_at = now(), completed_by = auth.uid() WHERE id = c.id;
  PERFORM log_activity(c.household_id, 'chore', member_name(auth.uid()) || ' completed "' || c.title || '"');
  IF c.recurrence IN ('daily','weekly','fortnightly','monthly') THEN
    next_due := COALESCE(c.due_date, current_date) + CASE c.recurrence
      WHEN 'daily' THEN interval '1 day' WHEN 'weekly' THEN interval '7 days'
      WHEN 'fortnightly' THEN interval '14 days' ELSE interval '1 month' END;
    next_user := c.assigned_to;
    IF c.rotate THEN
      WITH m AS (SELECT user_id, row_number() OVER (ORDER BY joined_at, user_id) rn, count(*) OVER () cnt FROM household_members WHERE household_id = c.household_id)
      SELECT m2.user_id INTO next_user FROM m m1 JOIN m m2 ON m2.rn = (m1.rn % m1.cnt) + 1 WHERE m1.user_id = c.assigned_to;
      IF next_user IS NULL THEN SELECT user_id INTO next_user FROM household_members WHERE household_id = c.household_id ORDER BY joined_at LIMIT 1; END IF;
    END IF;
    INSERT INTO chores (household_id, title, notes, assigned_to, due_date, recurrence, rotate, created_by)
    VALUES (c.household_id, c.title, c.notes, next_user, next_due, c.recurrence, c.rotate, c.created_by) RETURNING id INTO new_id;
  END IF;
  RETURN new_id;
END $$;

REVOKE EXECUTE ON FUNCTION public.create_household(text), public.join_household(text), public.regenerate_invite_code(), public.create_expense(text, numeric, uuid, text, date, jsonb), public.settle_up(uuid), public.complete_chore(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_household(text), public.join_household(text), public.regenerate_invite_code(), public.create_expense(text, numeric, uuid, text, date, jsonb), public.settle_up(uuid), public.complete_chore(uuid) TO authenticated;

-- triggers for activity + notifications
CREATE OR REPLACE FUNCTION public.on_chore_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL AND NEW.created_by = auth.uid() AND NOT EXISTS (SELECT 1 FROM chores WHERE id <> NEW.id AND title = NEW.title AND household_id = NEW.household_id AND completed_at > now() - interval '5 seconds') THEN
      PERFORM log_activity(NEW.household_id, 'chore', member_name(auth.uid()) || ' added chore "' || NEW.title || '"');
    END IF;
    IF NEW.assigned_to IS NOT NULL AND NEW.assigned_to IS DISTINCT FROM auth.uid() THEN
      INSERT INTO notifications (user_id, household_id, kind, message, link) VALUES (NEW.assigned_to, NEW.household_id, 'chore', 'You''ve been assigned "' || NEW.title || '"' || COALESCE(' — due ' || to_char(NEW.due_date,'DD Mon'), ''), '/chores');
    END IF;
  ELSIF TG_OP = 'UPDATE' AND NEW.assigned_to IS DISTINCT FROM OLD.assigned_to AND NEW.assigned_to IS NOT NULL AND NEW.assigned_to IS DISTINCT FROM auth.uid() THEN
    INSERT INTO notifications (user_id, household_id, kind, message, link) VALUES (NEW.assigned_to, NEW.household_id, 'chore', 'You''ve been assigned "' || NEW.title || '"', '/chores');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER chores_notify AFTER INSERT OR UPDATE ON public.chores FOR EACH ROW EXECUTE FUNCTION public.on_chore_change();

CREATE OR REPLACE FUNCTION public.on_bill_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM log_activity(NEW.household_id, 'bill', member_name(auth.uid()) || ' added bill "' || NEW.name || '" due ' || to_char(NEW.due_date,'DD Mon'));
    PERFORM notify_household(NEW.household_id, 'bill', 'New bill: ' || NEW.name || ' (£' || to_char(NEW.amount,'FM999999990.00') || ') due ' || to_char(NEW.due_date,'DD Mon'), '/bills');
  ELSIF NEW.paid AND NOT OLD.paid THEN
    PERFORM log_activity(NEW.household_id, 'bill', member_name(auth.uid()) || ' marked "' || NEW.name || '" as paid');
    PERFORM notify_household(NEW.household_id, 'bill', member_name(auth.uid()) || ' paid ' || NEW.name, '/bills');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER bills_notify AFTER INSERT OR UPDATE ON public.bills FOR EACH ROW EXECUTE FUNCTION public.on_bill_change();

CREATE OR REPLACE FUNCTION public.on_shopping_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM log_activity(NEW.household_id, 'shopping', member_name(auth.uid()) || ' added "' || NEW.name || '" to the shopping list');
  ELSIF NEW.purchased AND NOT OLD.purchased THEN
    PERFORM log_activity(NEW.household_id, 'shopping', member_name(auth.uid()) || ' bought "' || NEW.name || '"');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER shopping_log AFTER INSERT OR UPDATE ON public.shopping_items FOR EACH ROW EXECUTE FUNCTION public.on_shopping_change();

REVOKE EXECUTE ON FUNCTION public.on_chore_change(), public.on_bill_change(), public.on_shopping_change(), public.handle_new_user() FROM public, anon, authenticated;
