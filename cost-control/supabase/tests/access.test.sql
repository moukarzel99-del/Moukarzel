-- Checks the triggers and every role's rights. Run with: npx supabase test db
-- Works on any data already there and rolls everything back at the end.

begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- Three people sign up; a fourth asks for a role that does not exist
insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-000000000001', 'pm@test.local', '{"full_name": "Pia Manager", "role": "PM"}'),
  ('a0000000-0000-4000-8000-000000000002', 'qs@test.local', '{"full_name": "Quinn Surveyor", "role": "QS"}'),
  ('a0000000-0000-4000-8000-000000000003', 'eng@test.local', '{"full_name": "Eli Engineer", "role": "Engineer"}'),
  ('a0000000-0000-4000-8000-000000000004', 'odd@test.local', '{"role": "Owner"}');

select results_eq(
  $$ select full_name || ' ' || role from profiles where email like '%@test.local' order by email $$,
  array['Eli Engineer Engineer', 'odd Engineer', 'Pia Manager PM', 'Quinn Surveyor QS'],
  'signing up creates the profile; an unknown role becomes Engineer');

insert into projects (id, code, name, units, gross_floor_area_m2, start_date, end_date) values
  ('b0000000-0000-4000-8000-000000000001', 'T-1', 'Test one', 10, 1000, '2026-01-01', '2027-01-01'),
  ('b0000000-0000-4000-8000-000000000002', 'T-2', 'Test two', 10, 1000, '2026-01-01', '2027-01-01');
insert into boq_items (id, project_id, division_code, description, unit, quantity, unit_rate) values
  ('c0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', '03 30 00', 'Concrete', 'm3', 100, 150),
  ('c0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', '09 91 23', 'Paint', 'm2', 1000, 5);
insert into feasibility_models (project_id, name, expected_sales, land_cost, construction_cost, contingency_percent, other_cost)
  values ('b0000000-0000-4000-8000-000000000001', 'Base', 1000000, 200000, 500000, 5, 25000);
insert into monthly_progress (project_id, month, planned_cost, planned_progress_percent)
  values ('b0000000-0000-4000-8000-000000000001', '2026-01-01', 1000, 1);

select results_eq($$ select total_cost, profit from feasibility_models where name = 'Base' $$,
  $$ values (750000.00, 250000.00) $$, 'feasibility adds up cost and profit');
select lives_ok($$ insert into boq_items (project_id, division_code, description, unit) values
  ('b0000000-0000-4000-8000-000000000002', 'B2010', 'Wall', 'm2'), ('b0000000-0000-4000-8000-000000000002', 'B2010', 'Parapet', 'm2'),
  ('b0000000-0000-4000-8000-000000000002', '03 30 00', 'Concrete', 'm3'), ('b0000000-0000-4000-8000-000000000002', null, 'Not coded yet', 'm') $$,
  'items may share a code, carry a Revit assembly code, or have none');
select results_eq($$ select csi_division from boq_items where project_id = 'b0000000-0000-4000-8000-000000000002' order by description $$,
  array['03', null, null, null], 'only a CSI code gives a CSI division');
select throws_ok($$ insert into variations (project_id, boq_item_id, variation_no, title, amount)
  values ('b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'X', 'x', 1) $$,
  '23503', null, 'a variation cannot point at another project''s BOQ item');

create function pg_temp.login(who int) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', 'a0000000-0000-4000-8000-00000000000' || who, 'role', 'authenticated')::text, true),
    set_config('role', 'authenticated', true)
$$;
create function pg_temp.approved(item int) returns numeric language sql as $$
  select approved_variations from public.boq_items where id = ('c0000000-0000-4000-8000-00000000000' || item)::uuid
$$;
-- How many rows a statement really changed (row level security hides rows without an error)
create function pg_temp.changed(q text) returns int language plpgsql as $$
declare n int; begin execute q; get diagnostics n = row_count; return n; end $$;

-- ------------------------------------------------------------ Engineer ----
select pg_temp.login(3);
select is((select count(*)::int from boq_items where project_id = 'b0000000-0000-4000-8000-000000000001'), 2, 'Engineer reads the BOQ');
select ok((select count(*) from projects) >= 2, 'Engineer reads projects');
select is((select count(*)::int from feasibility_models), 0, 'Engineer sees no feasibility');
select is((select count(*)::int from payment_certificates), 0, 'Engineer sees no certificates');
select is((select count(*)::int from monthly_progress), 0, 'Engineer sees no progress costs');
select is((select count(*)::int from profiles), 1, 'Engineer sees only their own profile');
select lives_ok($$ update boq_items set quantity = 120, revit_element_id = 'STR-A' where id = 'c0000000-0000-4000-8000-000000000001' $$, 'Engineer updates a quantity');
select results_eq($$ select quantity_source::text, revit_synced_at is not null, original_amount from boq_items where id = 'c0000000-0000-4000-8000-000000000001' $$,
  $$ values ('Revit', true, 18000.00) $$, 'the import is marked as Revit and the amount follows');
select throws_ok($$ update boq_items set unit_rate = 1 where id = 'c0000000-0000-4000-8000-000000000001' $$, '42501', null, 'Engineer cannot change a rate');
select throws_ok($$ update boq_items set description = 'x' where id = 'c0000000-0000-4000-8000-000000000001' $$, '42501', null, 'Engineer cannot change a description');
select throws_ok($$ update boq_items set approved_variations = 9 where id = 'c0000000-0000-4000-8000-000000000001' $$, '42501', null, 'Engineer cannot type in approved variations');
select lives_ok($$ insert into boq_items (project_id, division_code, description, unit, quantity) values ('b0000000-0000-4000-8000-000000000001', '04 22 00', 'Block', 'm2', 50) $$, 'Engineer imports a new item');
select throws_ok($$ insert into boq_items (project_id, division_code, description, unit, quantity, unit_rate) values ('b0000000-0000-4000-8000-000000000001', '05 12 00', 'Steel', 'kg', 50, 3) $$, '42501', null, 'Engineer cannot import a rate');
select is(pg_temp.changed($$ delete from boq_items $$), 0, 'Engineer deletes no BOQ item');
select lives_ok($$ insert into variations (id, project_id, boq_item_id, variation_no, title, amount, requested_by) values
  ('d0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'V1', 'one', 1000, 'a0000000-0000-4000-8000-000000000001') $$, 'Engineer adds a pending variation');
select is((select requested_by from variations where variation_no = 'V1' and project_id = 'b0000000-0000-4000-8000-000000000001'),
  'a0000000-0000-4000-8000-000000000003'::uuid, 'and is recorded as the one who asked, whatever was sent');
select throws_ok($$ insert into variations (project_id, boq_item_id, variation_no, title, amount, status) values
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'V9', 'x', 1, 'Approved') $$, '42501', null, 'Engineer cannot add an approved variation');
select throws_ok($$ insert into variations (project_id, boq_item_id, variation_no, title, amount, status) values
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'V9', 'x', 1, 'Rejected') $$, '42501', null, 'Engineer cannot add a rejected variation');
select is(pg_temp.changed($$ update variations set status = 'Approved' $$), 0, 'Engineer approves nothing');
select throws_ok($$ insert into feasibility_models (project_id, name) values ('b0000000-0000-4000-8000-000000000001', 'x') $$, '42501', null, 'Engineer adds no feasibility');
select throws_ok($$ insert into payment_certificates (project_id, certificate_no, contractor, period_end) values ('b0000000-0000-4000-8000-000000000001', 'x', 'x', '2026-01-31') $$, '42501', null, 'Engineer adds no certificate');
select throws_ok($$ update profiles set role = 'PM' where id = 'a0000000-0000-4000-8000-000000000003' $$, '42501', null, 'Engineer cannot become PM');
select lives_ok($$ update profiles set full_name = 'Eli E.' where id = 'a0000000-0000-4000-8000-000000000003' $$, 'Engineer changes their own name');

-- ------------------------------------------------------------------ QS ----
select pg_temp.login(2);
select lives_ok($$ update boq_items set unit_rate = 160, quantity = 100 where id = 'c0000000-0000-4000-8000-000000000001' $$, 'QS changes a rate');
select throws_ok($$ update boq_items set approved_variations = 9 where id = 'c0000000-0000-4000-8000-000000000001' $$, '42501', null, 'QS cannot type in approved variations');
select throws_ok($$ insert into boq_items (project_id, division_code, description, unit, approved_variations) values ('b0000000-0000-4000-8000-000000000001', '05 12 00', 'Steel', 'kg', 5) $$, '42501', null, 'nor add an item with them');
select lives_ok($$ update feasibility_models set land_cost = 210000 where name = 'Base' $$, 'QS changes feasibility');
select lives_ok($$ insert into feasibility_models (project_id, name) values ('b0000000-0000-4000-8000-000000000001', 'Second') $$, 'QS adds feasibility');
select lives_ok($$ insert into variations (id, project_id, boq_item_id, variation_no, title, amount) values
  ('d0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'V2', 'two', -300) $$, 'QS adds a variation');
select lives_ok($$ update variations set amount = 1200 where id = 'd0000000-0000-4000-8000-000000000001' $$, 'QS changes a pending variation');
select throws_ok($$ update variations set status = 'Approved' where id = 'd0000000-0000-4000-8000-000000000001' $$, '42501', null, 'QS cannot approve a variation');
select throws_ok($$ insert into variations (project_id, boq_item_id, variation_no, title, amount, status) values
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'V9', 'x', 1, 'Approved') $$, '42501', null, 'QS cannot add an approved variation');
select lives_ok($$ insert into payment_certificates (id, project_id, certificate_no, contractor, period_end, work_done_to_date, retention_percent, previously_certified) values
  ('e0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'PC1', 'Contractor', '2026-01-31', 10000, 10, 2000) $$, 'QS adds a certificate');
select is((select net_due from payment_certificates where id = 'e0000000-0000-4000-8000-000000000001'), 7000.00, 'net due is worked out');
select lives_ok($$ update payment_certificates set status = 'Submitted' where id = 'e0000000-0000-4000-8000-000000000001' $$, 'QS submits it');
select throws_ok($$ update payment_certificates set status = 'Approved' where id = 'e0000000-0000-4000-8000-000000000001' $$, '42501', null, 'QS cannot approve it');
select throws_ok($$ update payment_certificates set status = 'Paid' where id = 'e0000000-0000-4000-8000-000000000001' $$, '42501', null, 'QS cannot mark it paid');
select is((select count(*)::int from monthly_progress where project_id = 'b0000000-0000-4000-8000-000000000001'), 1, 'QS reads progress');
select is(pg_temp.changed($$ update monthly_progress set planned_cost = 1 $$), 0, 'QS changes no progress');
select is(pg_temp.changed($$ update projects set name = 'x' $$), 0, 'QS changes no project');
select is(pg_temp.changed($$ delete from variations $$) + pg_temp.changed($$ delete from feasibility_models $$)
  + pg_temp.changed($$ delete from payment_certificates $$) + pg_temp.changed($$ delete from boq_items $$), 0, 'QS deletes nothing');
select throws_ok($$ update profiles set role = 'PM' where id = 'a0000000-0000-4000-8000-000000000002' $$, '42501', null, 'QS cannot become PM');

-- ---------------------------------------------- PM, and the BOQ trigger ----
select pg_temp.login(1);
select is(pg_temp.approved(1), 0.00, 'nothing approved yet');
select lives_ok($$ update variations set status = 'Approved' where id = 'd0000000-0000-4000-8000-000000000001' $$, 'PM approves the first');
select is(pg_temp.approved(1), 1200.00, 'the BOQ item follows');
select is((select revised_amount from boq_items where id = 'c0000000-0000-4000-8000-000000000001'), 17200.00, 'and so does its revised amount');
select ok((select decided_by = 'a0000000-0000-4000-8000-000000000001' and decided_at is not null from variations where id = 'd0000000-0000-4000-8000-000000000001'), 'the PM is recorded as the one who decided');
select lives_ok($$ update variations set status = 'Approved' where id = 'd0000000-0000-4000-8000-000000000001' $$, 'approving twice');
select is(pg_temp.approved(1), 1200.00, 'does not count twice');
select lives_ok($$ update variations set status = 'Approved' where id = 'd0000000-0000-4000-8000-000000000002' $$, 'PM approves the second');
select is(pg_temp.approved(1), 900.00, 'both are added up, one of them negative');
select lives_ok($$ update variations set boq_item_id = 'c0000000-0000-4000-8000-000000000002' where id = 'd0000000-0000-4000-8000-000000000002' $$, 'moved to another item');
select is(array[pg_temp.approved(1), pg_temp.approved(2)], array[1200.00, -300.00], 'both items are right');
select lives_ok($$ update variations set status = 'Rejected' where id = 'd0000000-0000-4000-8000-000000000001' $$, 'approval taken back');
select is(pg_temp.approved(1), 0.00, 'and out of the BOQ');
select is(pg_temp.changed($$ delete from variations where id = 'd0000000-0000-4000-8000-000000000002' $$), 1, 'PM deletes a variation');
select is(pg_temp.approved(2), 0.00, 'and it leaves the BOQ');
select throws_ok($$ update boq_items set approved_variations = 9 where id = 'c0000000-0000-4000-8000-000000000001' $$, '42501', null, 'even a PM cannot type in the total');
select throws_ok($$ delete from boq_items where id = 'c0000000-0000-4000-8000-000000000001' $$, '23503', null, 'an item with variations cannot be deleted');
select lives_ok($$ update variations set status = 'Approved' where id = 'd0000000-0000-4000-8000-000000000001' $$, 'approved again');
select lives_ok($$ update payment_certificates set status = 'Approved' where id = 'e0000000-0000-4000-8000-000000000001' $$, 'PM approves the certificate');
select ok((select approved_by = 'a0000000-0000-4000-8000-000000000001' from payment_certificates where id = 'e0000000-0000-4000-8000-000000000001'), 'and is recorded');
select ok((select count(*) from profiles) >= 4, 'PM reads all profiles');
select lives_ok($$ update profiles set role = 'QS' where id = 'a0000000-0000-4000-8000-000000000004' $$, 'PM changes someone''s role');
select lives_ok($$ insert into monthly_progress (project_id, month, planned_cost, planned_progress_percent) values ('b0000000-0000-4000-8000-000000000001', '2026-02-01', 1, 2) $$, 'PM adds progress');

-- -------------------------------------------------------------- import ----
create function pg_temp.import(items jsonb, source text default 'Revit') returns text language sql as $$
  select added || ' added, ' || updated || ' updated, ' || unchanged || ' unchanged'
  from public.import_boq_items('b0000000-0000-4000-8000-000000000001', items, source::public.quantity_source)
$$;

select pg_temp.login(2);
select is(pg_temp.import('[
  {"revit_element_id": " W1 ", "division_code": "04 22 00", "description": "Block wall", "unit": "m2", "quantity": 100.1234, "unit_rate": 20},
  {"revit_element_id": "D1", "division_code": "", "description": "Door", "unit": "no", "quantity": 5},
  {"description": "No element ID", "unit": "m", "quantity": 7, "unit_rate": 3}]', 'Excel'), '3 added, 0 updated, 0 unchanged', 'QS imports three new items');
select results_eq($$ select description, division_code, quantity, unit_rate, quantity_source::text, revit_synced_at is null
  from boq_items where project_id = 'b0000000-0000-4000-8000-000000000001' and revit_element_id in ('W1', 'D1') order by 1 $$,
  $$ values ('Block wall', '04 22 00', 100.123, 20.00, 'Excel', true), ('Door', null, 5.000, 0.00, 'Excel', true) $$, 'with the figures of the file');
select lives_ok($$ insert into variations (id, project_id, boq_item_id, variation_no, title, amount)
  select 'd0000000-0000-4000-8000-000000000003', project_id, id, 'V3', 'three', 500 from boq_items where revit_element_id = 'W1' and project_id = 'b0000000-0000-4000-8000-000000000001' $$, 'a variation on one of them');
select pg_temp.login(1);
select lives_ok($$ update variations set status = 'Approved' where id = 'd0000000-0000-4000-8000-000000000003' $$, 'gets approved');

select pg_temp.login(2);
select is(pg_temp.import('[
  {"revit_element_id": "W1", "division_code": "99", "description": "Other name", "unit": "m2", "quantity": 120, "unit_rate": 999},
  {"revit_element_id": "D1", "quantity": 5},
  {"revit_element_id": "W2", "description": "New wall", "unit": "m2", "quantity": 1}]'), '1 added, 1 updated, 1 unchanged', 'QS imports again');
select results_eq($$ select description, division_code, quantity, unit_rate, approved_variations, revised_amount, quantity_source::text, revit_synced_at is not null
  from boq_items where project_id = 'b0000000-0000-4000-8000-000000000001' and revit_element_id = 'W1' $$,
  $$ values ('Block wall', '04 22 00', 120.000, 20.00, 500.00, 2900.00, 'Revit', true) $$, 'only the quantity changes; rate and approved variations stay');
select throws_ok($$ select pg_temp.import('[{"revit_element_id": "W3", "description": "a", "unit": "m2", "quantity": 1}, {"revit_element_id": "W3", "description": "a", "unit": "m2", "quantity": 2}]') $$,
  '21000', null, 'the same element ID twice in one file is refused');
select throws_ok($$ select pg_temp.import('[{"revit_element_id": "W4", "description": "a", "unit": "m2", "quantity": 1}, {"revit_element_id": "W5", "unit": "m2", "quantity": 2}]') $$,
  '23502', null, 'a new item without a description is refused');
select throws_ok($$ select pg_temp.import('[{"revit_element_id": "W4", "description": "a", "unit": "m2", "quantity": -1}]') $$, '23514', null, 'and so is a negative quantity');
select is((select count(*)::int from boq_items where revit_element_id in ('W3', 'W4', 'W5') and project_id = 'b0000000-0000-4000-8000-000000000001'), 0, 'a refused import saves nothing at all');

select pg_temp.login(3);
select is(pg_temp.import('[{"revit_element_id": "W1", "quantity": 130}, {"revit_element_id": "W6", "description": "Wall", "unit": "m2", "quantity": 2}]', 'Excel'),
  '1 added, 1 updated, 0 unchanged', 'Engineer imports quantities');
select is((select unit_rate from boq_items where project_id = 'b0000000-0000-4000-8000-000000000001' and revit_element_id = 'W1'), 20.00, 'and the QS''s rate stays');
select throws_ok($$ select pg_temp.import('[{"revit_element_id": "W7", "description": "Wall", "unit": "m2", "quantity": 2, "unit_rate": 5}]') $$, '42501', null, 'Engineer cannot import a rate');

-- ---------------------------------------- what is approved stays closed ----
select pg_temp.login(2);
select is(pg_temp.changed($$ update variations set amount = 99999 where id = 'd0000000-0000-4000-8000-000000000001' $$), 0, 'QS cannot change an approved variation');
select is(pg_temp.changed($$ update payment_certificates set work_done_to_date = 99999 where id = 'e0000000-0000-4000-8000-000000000001' $$), 0, 'QS cannot change an approved certificate');

-- ------------------------------------------------ removed or signed out ----
select pg_temp.login(1);
select is(pg_temp.changed($$ delete from profiles where id = 'a0000000-0000-4000-8000-000000000003' $$), 1, 'PM removes the Engineer');
select pg_temp.login(3);
select is((select count(*)::int from projects) + (select count(*)::int from boq_items), 0, 'who then sees nothing');
select throws_ok($$ select pg_temp.import('[]') $$, '42501', 'Only a PM, QS or Engineer can import.', 'and cannot import');
select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$ select * from public.projects $$, '42501', null, 'a visitor cannot read projects');
select throws_ok($$ select * from public.profiles $$, '42501', null, 'a visitor cannot read profiles');
select throws_ok($$ select * from public.import_boq_items('b0000000-0000-4000-8000-000000000001', '[]', 'Revit') $$, '42501', null, 'a visitor cannot import');

select pg_temp.login(1);
select is(pg_temp.changed($$ delete from projects where id = 'b0000000-0000-4000-8000-000000000001' $$), 1, 'PM deletes a whole project');
select is((select count(*)::int from variations where project_id = 'b0000000-0000-4000-8000-000000000001')
  + (select count(*)::int from boq_items where project_id = 'b0000000-0000-4000-8000-000000000001'), 0, 'with everything in it');

reset role;
select * from finish();
rollback;
