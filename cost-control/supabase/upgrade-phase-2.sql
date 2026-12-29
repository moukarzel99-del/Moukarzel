-- Phase 2 (file import) for a database that already has the Phase 1 tables.
-- Run once in the SQL Editor. A new project does not need it: schema.sql has all of this.
-- Nothing is lost: columns are renamed, and existing items keep their figures.

begin;

alter type public.quantity_source add value 'Excel';

alter table public.boq_items
  drop constraint boq_items_project_id_csi_code_key,
  drop constraint boq_items_csi_code_check,
  drop column csi_division,
  alter column csi_code drop not null;
alter table public.boq_items rename column csi_code to division_code;
alter table public.boq_items rename column revit_reference to revit_element_id;
update public.boq_items set revit_element_id = nullif(btrim(revit_element_id), '') where revit_element_id is not null;
alter table public.boq_items
  add check (division_code <> ''),
  add column csi_division text generated always as (case when division_code ~ '^\d{2}' then left(division_code, 2) end) stored,
  add check (revit_element_id <> ''),
  add unique (project_id, revit_element_id);
create index boq_items_division_idx on public.boq_items (project_id, division_code);

-- The items of the sample project that come from Revit get an element ID to try the import with
update public.boq_items item set revit_element_id = mark.revit_element_id
from public.projects project, (values
  ('03 30 00', 'STR-C30'),
  ('04 22 00', 'W-BLK'),
  ('07 52 00', 'RF-MEM'),
  ('08 14 00', 'D-01'),
  ('08 51 13', 'WN-01'),
  ('09 24 00', 'FN-PL'),
  ('09 30 13', 'FN-TL'),
  ('09 91 23', 'FN-PT'),
  ('22 40 00', 'PL-01')
) as mark (division_code, revit_element_id)
where project.code = 'OCR-01' and item.project_id = project.id
  and item.division_code = mark.division_code and item.revit_element_id is null;

create or replace function private.guard_boq_item() returns trigger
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

commit;
