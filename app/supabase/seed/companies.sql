-- The first companies in the search. Safe to run again.
-- Names and cities come from the P@SHA member list of 2024. Arbisoft, Devsinc
-- and the city of Folio3 come from other public pages.

with input (name, city) as (
  values
    ('10Pearls', 'Karachi'),
    ('7Vals', 'Lahore'),
    ('Abacus Consulting', 'Lahore'),
    ('Afiniti', 'Lahore'),
    ('Arbisoft', 'Lahore'),
    ('Avanza Solutions', 'Karachi'),
    ('CodeNinja', 'Lahore'),
    ('Confiz', 'Lahore'),
    ('Contour Software', 'Karachi'),
    ('Cubix', 'Karachi'),
    ('CureMD', 'Lahore'),
    ('Devsinc', 'Lahore'),
    ('Emumba', 'Islamabad'),
    ('Folio3', 'Karachi'),
    ('Gaditek', 'Karachi'),
    ('Ibex', 'Karachi'),
    ('Inbox Business Technologies', 'Karachi'),
    ('InvoZone', 'Lahore'),
    ('NETSOL Technologies', 'Lahore'),
    ('Nextbridge', 'Lahore'),
    ('NorthBay Solutions', 'Lahore'),
    ('PureLogics', 'Lahore'),
    ('S&P Global', 'Islamabad'),
    ('Strategic Systems International', 'Lahore'),
    ('Systems Limited', 'Lahore'),
    ('Techlogix', 'Lahore'),
    ('Tintash', 'Lahore'),
    ('Tkxel', 'Lahore'),
    ('VentureDive', 'Karachi'),
    ('Xgrid', 'Islamabad')
)
insert into public.companies (name, city, status)
select i.name, i.city, 'approved'
from input i
where not exists (
  select 1 from public.companies c
  where c.status = 'approved' and lower(c.name) = lower(i.name)
);

-- Other names that people type.
insert into public.company_aliases (company_id, other_name)
select c.id, a.other_name
from (
  values
    ('10Pearls', 'TenPearls'),
    ('Ibex', 'IBEX Global'),
    ('Strategic Systems International', 'SSI'),
    ('Systems Limited', 'Systems Ltd'),
    ('Systems Limited', 'Systems Ltd.')
) as a (name, other_name)
join public.companies c on c.name = a.name and c.status = 'approved'
on conflict do nothing;
