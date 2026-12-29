-- Sample data: one invented project, for trying the app. Run after schema.sql.
-- Every name and figure here is made up. Remove it all later with:
--   delete from public.projects where code = 'OCR-01';

begin;

insert into public.projects (id, code, name, location, units, gross_floor_area_m2, currency, start_date, end_date)
values (
  '0c000000-0000-4000-8000-000000000001', 'OCR-01', 'Olive Court Residences', 'Sample site',
  48, 7200, 'USD', '2026-09-01', '2028-02-29'
);

-- 15 items, $3,386,210 in total before variations
insert into public.boq_items (project_id, division_code, revit_element_id, description, unit, quantity, unit_rate, quantity_source, revit_synced_at)
select '0c000000-0000-4000-8000-000000000001', division_code, revit_element_id, description, unit, quantity, unit_rate,
  source::public.quantity_source, case when source = 'Revit' then timestamptz '2026-12-01 09:00+00' end
from (values
  ('03 20 00', null,      'Reinforcing steel, supply, cut, bend and fix',            'tonne',   365,   980.00, 'Manual'),
  ('03 30 00', 'STR-C30', 'Reinforced concrete C30, formwork included',              'm3',     3280,   168.00, 'Revit'),
  ('04 22 00', 'W-BLK',   'Concrete block walls, 15 and 20 cm',                      'm2',    11800,    19.50, 'Revit'),
  ('07 52 00', 'RF-MEM',  'Bituminous membrane waterproofing, roofs and terraces',   'm2',     2150,    24.00, 'Revit'),
  ('08 14 00', 'D-01',    'Interior wood doors with frames and ironmongery',         'no',      312,   285.00, 'Revit'),
  ('08 51 13', 'WN-01',   'Aluminium windows, double glazed',                        'm2',     1460,   215.00, 'Revit'),
  ('09 24 00', 'FN-PL',   'Cement plaster, walls and ceilings',                      'm2',    26500,     9.50, 'Revit'),
  ('09 30 13', 'FN-TL',   'Porcelain and ceramic tiling, floors and walls',          'm2',     9850,    34.00, 'Revit'),
  ('09 91 23', 'FN-PT',   'Interior painting, three coats',                          'm2',    31200,     5.50, 'Revit'),
  ('12 35 30', null,      'Kitchen cabinets and worktops',                           'no',       48,  4250.00, 'Manual'),
  ('14 21 00', null,      'Passenger lifts, 8 persons, 7 stops',                     'no',        3, 49500.00, 'Manual'),
  ('22 40 00', 'PL-01',   'Sanitary fixtures and fittings',                          'no',      624,   265.00, 'Revit'),
  ('23 81 26', null,      'Split air conditioning units',                            'no',      156,   790.00, 'Manual'),
  ('26 20 00', null,      'Low-voltage electrical installation, for each apartment', 'no',       48,  6400.00, 'Manual'),
  ('31 23 16', null,      'Excavation and disposal off site',                        'm3',     9600,     9.00, 'Manual')
) as item (division_code, revit_element_id, description, unit, quantity, unit_rate, source);

-- One of each status. Only the approved one reaches the BOQ: tiling goes up by $18,600.
insert into public.variations (project_id, boq_item_id, variation_no, title, reason, amount, status, decided_at)
select b.project_id, b.id, v.variation_no, v.title, v.reason, v.amount,
  v.status::public.variation_status, v.decided_at::timestamptz
from (values
  ('VO-001', '09 30 13', 'Larger porcelain tiles in living rooms',
   'Client changed from 60x60 to 80x80 cm in all apartments', 18600.00, 'Approved', '2026-11-17 10:30+00'),
  ('VO-002', '23 81 26', 'Extra AC unit in the 18 larger apartments',
   'Heat load of the west side is higher than in the first design', 14220.00, 'Pending', null),
  ('VO-003', '07 52 00', 'Second waterproofing layer on terraces',
   'Asked by the contractor; the specified membrane is enough', 9400.00, 'Rejected', '2026-12-08 14:00+00')
) as v (variation_no, division_code, title, reason, amount, status, decided_at)
join public.boq_items b on b.division_code = v.division_code and b.project_id = '0c000000-0000-4000-8000-000000000001';

-- First four months of the S-curve. Costs are for the month, progress is the total so far.
insert into public.monthly_progress
  (project_id, month, planned_cost, actual_cost, planned_progress_percent, actual_progress_percent, notes)
values
  ('0c000000-0000-4000-8000-000000000001', '2026-09-01',  78000,  71500,  2.30,  2.10, 'Site set up, excavation started'),
  ('0c000000-0000-4000-8000-000000000001', '2026-10-01', 142500, 139800,  6.51,  6.20, 'Excavation finished, foundations started'),
  ('0c000000-0000-4000-8000-000000000001', '2026-11-01', 196000, 181300, 12.30, 11.30, 'Basement walls, 6 days lost to rain'),
  ('0c000000-0000-4000-8000-000000000001', '2026-12-01', 247500, 233900, 19.61, 17.90, 'Ground floor slab poured');

commit;
