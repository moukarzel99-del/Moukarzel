-- Cost control: tables, automatic totals and access rules.
-- Run once on an empty Supabase project (SQL Editor, or psql), then run seed.sql.
-- Everything is one transaction: if a line fails, nothing is created.

begin;

-- ---------------------------------------------------------------- types ----

create type public.app_role as enum ('PM', 'QS', 'Engineer');
create type public.variation_status as enum ('Pending', 'Approved', 'Rejected');
create type public.certificate_status as enum ('Draft', 'Submitted', 'Approved', 'Paid');
create type public.quantity_source as enum ('Manual', 'Revit', 'Excel');

-- --------------------------------------------------------------- tables ----

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  role public.app_role not null default 'Engineer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  location text,
  units integer not null check (units > 0),
  gross_floor_area_m2 numeric(12, 2) not null check (gross_floor_area_m2 > 0),
  currency char(3) not null default 'USD',
  start_date date not null,
  end_date date not null check (end_date > start_date),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.feasibility_models (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  expected_sales numeric(16, 2) not null default 0 check (expected_sales >= 0),
  land_cost numeric(16, 2) not null default 0 check (land_cost >= 0),
  construction_cost numeric(16, 2) not null default 0 check (construction_cost >= 0),
  contingency_percent numeric(5, 2) not null default 0 check (contingency_percent between 0 and 100),
  professional_fees numeric(16, 2) not null default 0 check (professional_fees >= 0),
  marketing_cost numeric(16, 2) not null default 0 check (marketing_cost >= 0),
  finance_cost numeric(16, 2) not null default 0 check (finance_cost >= 0),
  other_cost numeric(16, 2) not null default 0 check (other_cost >= 0),
  total_cost numeric(16, 2) generated always as (
    land_cost + construction_cost * (1 + contingency_percent / 100)
    + professional_fees + marketing_cost + finance_cost + other_cost
  ) stored,
  profit numeric(16, 2) generated always as (
    expected_sales - (
      land_cost + construction_cost * (1 + contingency_percent / 100)
      + professional_fees + marketing_cost + finance_cost + other_cost
    )
  ) stored,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, name)
);

create table public.boq_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  -- CSI MasterFormat ("03", "03 30 00", "03 30 00.10") or a Revit assembly code ("B2010").
  -- Several items may share one. Empty until someone codes the item.
  division_code text check (division_code <> ''),
  csi_division text generated always as (case when division_code ~ '^\d{2}' then left(division_code, 2) end) stored,
  description text not null,
  unit text not null,
  quantity numeric(16, 3) not null default 0 check (quantity >= 0),
  unit_rate numeric(14, 2) not null default 0 check (unit_rate >= 0),
  original_amount numeric(16, 2) generated always as (quantity * unit_rate) stored,
  -- Kept by the trigger on variations. Nobody types it in.
  approved_variations numeric(16, 2) not null default 0,
  revised_amount numeric(16, 2) generated always as (quantity * unit_rate + approved_variations) stored,
  quantity_source public.quantity_source not null default 'Manual',
  -- What an import finds the item by: Revit element ID or type mark, or the item code of an Excel BOQ
  revit_element_id text check (revit_element_id <> ''),
  revit_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, revit_element_id),
  unique (id, project_id)
);

create table public.variations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  boq_item_id uuid not null,
  variation_no text not null,
  title text not null,
  reason text,
  -- Negative for work taken out
  amount numeric(16, 2) not null,
  status public.variation_status not null default 'Pending',
  requested_by uuid references public.profiles (id) on delete set null,
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, variation_no),
  -- The BOQ item must be in the same project. An item that has variations cannot be deleted.
  foreign key (boq_item_id, project_id) references public.boq_items (id, project_id)
);

create table public.payment_certificates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  certificate_no text not null,
  contractor text not null,
  period_end date not null,
  work_done_to_date numeric(16, 2) not null default 0 check (work_done_to_date >= 0),
  retention_percent numeric(5, 2) not null default 10 check (retention_percent between 0 and 100),
  previously_certified numeric(16, 2) not null default 0 check (previously_certified >= 0),
  deductions numeric(16, 2) not null default 0 check (deductions >= 0),
  net_due numeric(16, 2) generated always as (
    work_done_to_date * (1 - retention_percent / 100) - previously_certified - deductions
  ) stored,
  status public.certificate_status not null default 'Draft',
  prepared_by uuid references public.profiles (id) on delete set null,
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, certificate_no)
);

-- One row a month. Costs are for that month; progress is the total reached by its end.
create table public.monthly_progress (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  planned_cost numeric(16, 2) not null default 0 check (planned_cost >= 0),
  actual_cost numeric(16, 2) check (actual_cost >= 0),
  planned_progress_percent numeric(5, 2) not null check (planned_progress_percent between 0 and 100),
  actual_progress_percent numeric(5, 2) check (actual_progress_percent between 0 and 100),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, month)
);

create index boq_items_division_idx on public.boq_items (project_id, division_code);
create index variations_boq_item_idx on public.variations (boq_item_id, project_id);
create index variations_requested_by_idx on public.variations (requested_by);
create index variations_decided_by_idx on public.variations (decided_by);
create index payment_certificates_prepared_by_idx on public.payment_certificates (prepared_by);
create index payment_certificates_approved_by_idx on public.payment_certificates (approved_by);

-- ----------------------------------------------------- helper functions ----
-- In their own schema, so the public API cannot call them.

create schema private;
grant usage on schema private to authenticated;

-- Role of the signed-in person, or null when they have no profile (then every rule says no).
create function private.user_role() returns public.app_role
language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = (select auth.uid()) $$;

revoke execute on function private.user_role() from public;
grant execute on function private.user_role() to authenticated;

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ------------------------------------------------------- new team member ----

-- Signing up creates the profile. The role is read here once; editing the account's
-- own metadata later changes nothing. A missing or unknown role becomes Engineer,
-- the one with the least access.
create function private.create_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  wanted text := new.raw_user_meta_data ->> 'role';
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)), 120),
    case when wanted in ('PM', 'QS', 'Engineer') then wanted::public.app_role else 'Engineer' end
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.create_profile();

create function private.copy_new_email() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (new.email is distinct from old.email and new.email is not null)
  execute function private.copy_new_email();

-- ------------------------------------------ approved variations -> BOQ ----

-- Adds up the approved variations of the BOQ item again whenever one is approved,
-- changed, moved, reopened or deleted. A fresh sum cannot drift or count twice.
create function private.sync_approved_variations() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  item uuid;
  total numeric(16, 2);
begin
  for item in
    select distinct x from unnest(array[old.boq_item_id, new.boq_item_id]) as x
    where x is not null order by x
  loop
    -- Lock first, add up second: two approvals at the same moment are then both counted.
    perform 1 from public.boq_items where id = item for no key update;

    select coalesce(sum(amount), 0) into total
    from public.variations where boq_item_id = item and status = 'Approved';

    update public.boq_items set approved_variations = total
    where id = item and approved_variations is distinct from total;
  end loop;
  return null;
end $$;

create trigger sync_approved_variations
  after insert or delete or update of status, amount, boq_item_id on public.variations
  for each row execute function private.sync_approved_variations();

-- -------------------------------------------------- rules inside a row ----
-- Row level security decides which rows a role may touch. These triggers decide which
-- columns. They apply to people using the app ("authenticated"), not to the SQL Editor
-- or to the trigger above, which run as the database owner.

create function private.guard_profile() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if current_user = 'authenticated'
    and private.user_role() is distinct from 'PM'
    and (new.id, new.email, new.role) is distinct from (old.id, old.email, old.role)
  then
    raise exception 'Only a PM can change a role.' using errcode = '42501';
  end if;
  return new;
end $$;

create function private.guard_boq_item() returns trigger
language plpgsql set search_path = ''
as $$
declare
  -- What a Revit import may change, plus the columns the database fills in itself
  import_columns constant text[] := array[
    'quantity', 'quantity_source', 'revit_element_id', 'revit_synced_at',
    'updated_at', 'csi_division', 'original_amount', 'revised_amount'
  ];
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if new.approved_variations is distinct from (case when tg_op = 'UPDATE' then old.approved_variations else 0 end) then
    raise exception 'Approved variations are added up automatically and cannot be typed in.' using errcode = '42501';
  end if;

  if private.user_role() = 'Engineer' then
    if tg_op = 'INSERT' and new.unit_rate <> 0 then
      raise exception 'An Engineer imports quantities only. A QS or PM sets the rate.' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and (to_jsonb(new) - import_columns) is distinct from (to_jsonb(old) - import_columns) then
      raise exception 'An Engineer can only change quantities.' using errcode = '42501';
    end if;
    new.quantity_source := 'Revit';
    new.revit_synced_at := now();
  end if;
  return new;
end $$;

-- Who asked and who decided are recorded here, so they cannot be typed in.
create function private.stamp_variation() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.requested_by := (select auth.uid());
  else
    new.requested_by := old.requested_by;
  end if;

  if new.status = 'Pending' then
    new.decided_by := null;
    new.decided_at := null;
  elsif tg_op = 'INSERT' or new.status is distinct from old.status then
    new.decided_by := (select auth.uid());
    new.decided_at := now();
  else
    new.decided_by := old.decided_by;
    new.decided_at := old.decided_at;
  end if;
  return new;
end $$;

create function private.stamp_certificate() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.prepared_by := (select auth.uid());
  else
    new.prepared_by := old.prepared_by;
  end if;

  if new.status in ('Draft', 'Submitted') then
    new.approved_by := null;
    new.approved_at := null;
  elsif tg_op = 'INSERT' or old.status in ('Draft', 'Submitted') then
    new.approved_by := (select auth.uid());
    new.approved_at := now();
  else
    new.approved_by := old.approved_by;
    new.approved_at := old.approved_at;
  end if;
  return new;
end $$;

create trigger guard_profile before update on public.profiles
  for each row execute function private.guard_profile();
create trigger guard_boq_item before insert or update on public.boq_items
  for each row execute function private.guard_boq_item();
create trigger stamp_variation before insert or update on public.variations
  for each row execute function private.stamp_variation();
create trigger stamp_certificate before insert or update on public.payment_certificates
  for each row execute function private.stamp_certificate();

create trigger touch_updated_at before update on public.profiles
  for each row execute function private.touch_updated_at();
create trigger touch_updated_at before update on public.projects
  for each row execute function private.touch_updated_at();
create trigger touch_updated_at before update on public.feasibility_models
  for each row execute function private.touch_updated_at();
create trigger touch_updated_at before update on public.boq_items
  for each row execute function private.touch_updated_at();
create trigger touch_updated_at before update on public.variations
  for each row execute function private.touch_updated_at();
create trigger touch_updated_at before update on public.payment_certificates
  for each row execute function private.touch_updated_at();
create trigger touch_updated_at before update on public.monthly_progress
  for each row execute function private.touch_updated_at();

-- -------------------------------------------------------------- import ----

-- Saves the rows of a Revit schedule or an Excel BOQ, all of them or none.
-- An element ID the project already has: only its quantity changes. The rate, the approved
-- variations, the description and the unit stay. Any other row becomes a new BOQ item.
-- Runs as the person who calls it, so the access rules and guard_boq_item apply too.
create function public.import_boq_items(target_project uuid, items jsonb, source public.quantity_source)
returns table (added integer, updated integer, unchanged integer)
language plpgsql set search_path = ''
as $$
begin
  if (private.user_role() in ('PM', 'QS', 'Engineer')) is not true then
    raise exception 'Only a PM, QS or Engineer can import.' using errcode = '42501';
  end if;

  -- One import at a time in each project
  perform pg_advisory_xact_lock(hashtextextended(target_project::text, 0));

  with file as (
    select
      nullif(btrim(r.revit_element_id), '') as revit_element_id,
      nullif(btrim(r.division_code), '') as division_code,
      nullif(btrim(r.description), '') as description,
      nullif(btrim(r.unit), '') as unit,
      round(r.quantity, 3) as quantity,
      coalesce(r.unit_rate, 0) as unit_rate
    from jsonb_to_recordset(items) as r (
      revit_element_id text, division_code text, description text, unit text, quantity numeric, unit_rate numeric
    )
  ), matched as (
    select file.*, item.id as item_id, item.quantity as old_quantity,
      item.description as old_description, item.unit as old_unit
    from file
    left join public.boq_items item
      on item.project_id = target_project and item.revit_element_id = file.revit_element_id
  ), saved as (
    insert into public.boq_items as item (
      project_id, revit_element_id, division_code, description, unit,
      quantity, unit_rate, quantity_source, revit_synced_at
    )
    select target_project, revit_element_id, division_code, coalesce(description, old_description), coalesce(unit, old_unit),
      quantity, unit_rate, source, case when source = 'Revit' then now() end
    from matched
    on conflict (project_id, revit_element_id) do update set
      quantity = excluded.quantity,
      quantity_source = excluded.quantity_source,
      revit_synced_at = coalesce(excluded.revit_synced_at, item.revit_synced_at)
  )
  select
    count(*) filter (where item_id is null),
    count(*) filter (where old_quantity <> quantity),
    count(*) filter (where old_quantity = quantity)
  into added, updated, unchanged
  from matched;

  return next;
end $$;

revoke execute on function public.import_boq_items(uuid, jsonb, public.quantity_source) from public, anon;
grant execute on function public.import_boq_items(uuid, jsonb, public.quantity_source) to authenticated;

-- ---------------------------------------------------- row level security ----
--
--                         PM     QS                       Engineer
--   profiles              all    own name                 own name
--   projects              all    read                     read
--   feasibility_models    all    read, write              -
--   boq_items             all    read, write              read, quantities (guard_boq_item)
--   variations            all    read, write, no approve  read, add as Pending
--   payment_certificates  all    read, write, no approve  -
--   monthly_progress      all    read                     -
--
-- Only a PM deletes. A visitor who is not signed in reaches nothing.

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.feasibility_models enable row level security;
alter table public.boq_items enable row level security;
alter table public.variations enable row level security;
alter table public.payment_certificates enable row level security;
alter table public.monthly_progress enable row level security;

revoke all on
  public.profiles, public.projects, public.feasibility_models, public.boq_items,
  public.variations, public.payment_certificates, public.monthly_progress
from anon, authenticated;

grant select, insert, update, delete on
  public.profiles, public.projects, public.feasibility_models, public.boq_items,
  public.variations, public.payment_certificates, public.monthly_progress
to authenticated;

grant all on
  public.profiles, public.projects, public.feasibility_models, public.boq_items,
  public.variations, public.payment_certificates, public.monthly_progress
to service_role;

-- profiles
create policy "Read own profile, PM reads all" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.user_role()) = 'PM');
create policy "PM adds profiles" on public.profiles for insert to authenticated
  with check ((select private.user_role()) = 'PM');
create policy "Change own profile, PM changes all" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select private.user_role()) = 'PM')
  with check (id = (select auth.uid()) or (select private.user_role()) = 'PM');
create policy "PM deletes profiles" on public.profiles for delete to authenticated
  using ((select private.user_role()) = 'PM');

-- projects
create policy "Team reads projects" on public.projects for select to authenticated
  using ((select private.user_role()) in ('PM', 'QS', 'Engineer'));
create policy "PM adds projects" on public.projects for insert to authenticated
  with check ((select private.user_role()) = 'PM');
create policy "PM changes projects" on public.projects for update to authenticated
  using ((select private.user_role()) = 'PM')
  with check ((select private.user_role()) = 'PM');
create policy "PM deletes projects" on public.projects for delete to authenticated
  using ((select private.user_role()) = 'PM');

-- feasibility_models
create policy "PM and QS read feasibility" on public.feasibility_models for select to authenticated
  using ((select private.user_role()) in ('PM', 'QS'));
create policy "PM and QS add feasibility" on public.feasibility_models for insert to authenticated
  with check ((select private.user_role()) in ('PM', 'QS'));
create policy "PM and QS change feasibility" on public.feasibility_models for update to authenticated
  using ((select private.user_role()) in ('PM', 'QS'))
  with check ((select private.user_role()) in ('PM', 'QS'));
create policy "PM deletes feasibility" on public.feasibility_models for delete to authenticated
  using ((select private.user_role()) = 'PM');

-- boq_items
create policy "Team reads BOQ" on public.boq_items for select to authenticated
  using ((select private.user_role()) in ('PM', 'QS', 'Engineer'));
create policy "Team adds BOQ items" on public.boq_items for insert to authenticated
  with check ((select private.user_role()) in ('PM', 'QS', 'Engineer'));
create policy "Team changes BOQ items" on public.boq_items for update to authenticated
  using ((select private.user_role()) in ('PM', 'QS', 'Engineer'))
  with check ((select private.user_role()) in ('PM', 'QS', 'Engineer'));
create policy "PM deletes BOQ items" on public.boq_items for delete to authenticated
  using ((select private.user_role()) = 'PM');

-- variations. A QS cannot approve one, nor touch one that is already approved:
-- changing its amount would change what the PM approved.
create policy "Team reads variations" on public.variations for select to authenticated
  using ((select private.user_role()) in ('PM', 'QS', 'Engineer'));
create policy "Team adds variations, only PM as approved" on public.variations for insert to authenticated
  with check (
    (select private.user_role()) = 'PM'
    or ((select private.user_role()) = 'QS' and status <> 'Approved')
    or ((select private.user_role()) = 'Engineer' and status = 'Pending')
  );
create policy "PM changes variations, QS until approved" on public.variations for update to authenticated
  using (
    (select private.user_role()) = 'PM'
    or ((select private.user_role()) = 'QS' and status <> 'Approved')
  )
  with check (
    (select private.user_role()) = 'PM'
    or ((select private.user_role()) = 'QS' and status <> 'Approved')
  );
create policy "PM deletes variations" on public.variations for delete to authenticated
  using ((select private.user_role()) = 'PM');

-- payment_certificates. Same rule: a QS prepares and submits, a PM approves and pays.
create policy "PM and QS read certificates" on public.payment_certificates for select to authenticated
  using ((select private.user_role()) in ('PM', 'QS'));
create policy "PM and QS add certificates, only PM as approved" on public.payment_certificates for insert to authenticated
  with check (
    (select private.user_role()) = 'PM'
    or ((select private.user_role()) = 'QS' and status in ('Draft', 'Submitted'))
  );
create policy "PM changes certificates, QS until approved" on public.payment_certificates for update to authenticated
  using (
    (select private.user_role()) = 'PM'
    or ((select private.user_role()) = 'QS' and status in ('Draft', 'Submitted'))
  )
  with check (
    (select private.user_role()) = 'PM'
    or ((select private.user_role()) = 'QS' and status in ('Draft', 'Submitted'))
  );
create policy "PM deletes certificates" on public.payment_certificates for delete to authenticated
  using ((select private.user_role()) = 'PM');

-- monthly_progress
create policy "PM and QS read progress" on public.monthly_progress for select to authenticated
  using ((select private.user_role()) in ('PM', 'QS'));
create policy "PM adds progress" on public.monthly_progress for insert to authenticated
  with check ((select private.user_role()) = 'PM');
create policy "PM changes progress" on public.monthly_progress for update to authenticated
  using ((select private.user_role()) = 'PM')
  with check ((select private.user_role()) = 'PM');
create policy "PM deletes progress" on public.monthly_progress for delete to authenticated
  using ((select private.user_role()) = 'PM');

commit;
