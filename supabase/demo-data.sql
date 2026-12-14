-- Colombina B2B: datos demostrativos para una base ya inicializada.
-- Ejecutar en Supabase SQL Editor después de setup.sql (o de la migración y seed).
--
-- Antes de ejecutar:
-- 1. Crea DOS usuarios en Authentication > Users (sin contraseñas en este archivo).
-- 2. Reemplaza los dos correos de abajo. Deben ser cuentas distintas.
-- 3. Ejecuta el archivo completo. Es reutilizable: no duplica los datos demo.
--
-- La cuenta administradora recibe ADMIN. La otra queda como DISTRIBUTOR y obtiene
-- un distribuidor, acuerdo comercial, productos, pedidos y evaluación de crédito.

begin;

create temp table demo_context (
  admin_id uuid not null,
  distributor_profile_id uuid not null,
  distributor_id uuid,
  agreement_id uuid
) on commit drop;

do $$
declare
  v_admin_email text := 'REEMPLAZAR_CORREO_ADMIN';
  v_distributor_email text := 'REEMPLAZAR_CORREO_DISTRIBUIDOR';
  v_admin_id uuid;
  v_distributor_id uuid;
begin
  if v_admin_email like 'REEMPLAZAR_%' or v_distributor_email like 'REEMPLAZAR_%' then
    raise exception 'Reemplaza REEMPLAZAR_CORREO_ADMIN y REEMPLAZAR_CORREO_DISTRIBUIDOR';
  end if;

  select id into v_admin_id
  from auth.users
  where lower(email) = lower(v_admin_email);
  if v_admin_id is null then
    raise exception 'No existe el usuario administrador: %', v_admin_email;
  end if;

  select id into v_distributor_id
  from auth.users
  where lower(email) = lower(v_distributor_email);
  if v_distributor_id is null then
    raise exception 'No existe el usuario distribuidor: %', v_distributor_email;
  end if;
  if v_admin_id = v_distributor_id then
    raise exception 'El administrador y el distribuidor deben ser usuarios distintos';
  end if;

  -- También cubre usuarios creados antes de que existiera el trigger de Auth.
  insert into public.profiles (id, full_name, email, status)
  select id, coalesce(nullif(raw_user_meta_data->>'full_name', ''), 'Administrador demo'), email, 'ACTIVE'
  from auth.users where id = v_admin_id
  on conflict (id) do update set
    full_name = excluded.full_name,
    email = excluded.email,
    status = 'ACTIVE';

  insert into public.profiles (id, full_name, email, status)
  select id, coalesce(nullif(raw_user_meta_data->>'full_name', ''), 'Distribuidor demo'), email, 'ACTIVE'
  from auth.users where id = v_distributor_id
  on conflict (id) do update set
    full_name = excluded.full_name,
    email = excluded.email,
    status = 'ACTIVE';

  if exists (
    select 1 from public.profile_roles
    where profile_id = v_distributor_id and role_code <> 'DISTRIBUTOR'
  ) then
    raise exception 'La cuenta distribuidora ya tiene un rol interno; usa otra cuenta';
  end if;

  insert into public.profile_roles (profile_id, role_code)
  values (v_admin_id, 'ADMIN')
  on conflict do nothing;

  insert into public.profile_roles (profile_id, role_code, assigned_by)
  values (v_distributor_id, 'DISTRIBUTOR', v_admin_id)
  on conflict do nothing;

  insert into demo_context (admin_id, distributor_profile_id)
  values (v_admin_id, v_distributor_id);
end $$;

insert into public.zones (id, name) values
  ('10000000-0000-4000-8000-000000000001', 'Norte'),
  ('10000000-0000-4000-8000-000000000002', 'Norte Chico'),
  ('10000000-0000-4000-8000-000000000003', 'Sur'),
  ('10000000-0000-4000-8000-000000000004', 'Centro'),
  ('10000000-0000-4000-8000-000000000005', 'Selva')
on conflict do nothing;

insert into public.catalogs (id, name, description) values
  ('20000000-0000-4000-8000-000000000001', 'Portafolio general', 'Catálogo académico Colombina'),
  ('20000000-0000-4000-8000-000000000002', 'Portafolio campaña verano', 'Productos demostrativos para acuerdos comerciales')
on conflict do nothing;

insert into public.products (id, sku, name, description, category, base_price, stock_simulated) values
  ('30000000-0000-4000-8000-000000000001', 'BBB-001', 'Bon Bon Bum', 'Caja de paletas con chicle', 'Confitería', 50.00, 1000),
  ('30000000-0000-4000-8000-000000000002', 'NUC-001', 'Nucita', 'Caja de crema de chocolate y vainilla', 'Chocolatería', 40.00, 500),
  ('30000000-0000-4000-8000-000000000003', 'CRA-001', 'Crakeñas', 'Caja de galletas saladas', 'Galletas', 30.00, 800),
  ('30000000-0000-4000-8000-000000000004', 'CHP-001', 'Choco Break', 'Barra de chocolate con maní', 'Chocolatería', 36.00, 650),
  ('30000000-0000-4000-8000-000000000005', 'TTR-001', 'Tutti Frutti', 'Surtido de caramelos masticables', 'Confitería', 28.00, 900),
  ('30000000-0000-4000-8000-000000000006', 'WAF-001', 'Wafer Bridge', 'Wafer cubierto de chocolate', 'Galletas', 42.00, 450)
on conflict do nothing;

insert into public.catalog_products (catalog_id, product_id)
select c.id, p.id
from public.catalogs c
cross join public.products p
where c.id = '20000000-0000-4000-8000-000000000001'
  and p.sku in ('BBB-001', 'NUC-001', 'CRA-001')
on conflict do nothing;

insert into public.catalog_products (catalog_id, product_id)
select c.id, p.id
from public.catalogs c
cross join public.products p
where c.id = '20000000-0000-4000-8000-000000000002'
  and p.sku in ('BBB-001', 'NUC-001', 'CHP-001', 'TTR-001', 'WAF-001')
on conflict do nothing;

with saved as (
  insert into public.distributors (
    profile_id, ruc, business_name, address, contact_name, phone, zone_id,
    current_debt, overdue_debt
  )
  select
    d.distributor_profile_id,
    '20601234567',
    'Distribuidora Demo S.A.C.',
    'Av. Industrial 123, Lima',
    'Contacto Demo',
    '999 555 111',
    '10000000-0000-4000-8000-000000000004',
    1250.00,
    0.00
  from demo_context d
  on conflict (profile_id) do update set
    ruc = excluded.ruc,
    business_name = excluded.business_name,
    address = excluded.address,
    contact_name = excluded.contact_name,
    phone = excluded.phone,
    zone_id = excluded.zone_id,
    status = 'ACTIVE',
    current_debt = excluded.current_debt,
    overdue_debt = excluded.overdue_debt
  returning id
)
update demo_context set distributor_id = (select id from saved);

do $$
declare
  v_agreement_id uuid;
begin
  select a.id into v_agreement_id
  from public.commercial_agreements a
  join demo_context d on d.distributor_id = a.distributor_id
  where a.status = 'ACTIVE'
  order by a.created_at desc
  limit 1;

  if v_agreement_id is null then
    insert into public.commercial_agreements (
      distributor_id, payment_method, discount_percentage, credit_limit,
      valid_from, valid_until, status, created_by
    )
    select distributor_id, 'CREDIT', 10.00, 15000.00, current_date - 30,
      current_date + 365, 'ACTIVE', admin_id
    from demo_context
    returning id into v_agreement_id;
  else
    update public.commercial_agreements
    set payment_method = 'CREDIT', discount_percentage = 10.00,
        credit_limit = 15000.00, valid_from = current_date - 30,
        valid_until = current_date + 365
    where id = v_agreement_id;
  end if;

  update demo_context set agreement_id = v_agreement_id;
end $$;

insert into public.agreement_catalogs (agreement_id, catalog_id)
select d.agreement_id, c.id
from demo_context d
join public.catalogs c on c.id in (
  '20000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000002'
)
on conflict do nothing;

-- Pedidos con estados representativos para las pantallas de Ventas, Crédito y Formalización.
insert into public.orders (
  id, order_number, distributor_id, commercial_agreement_id, payment_method,
  status, requested_delivery_date, confirmed_delivery_date, subtotal,
  discount_total, total, credit_limit_snapshot
)
select
  '40000000-0000-4000-8000-000000000001', 'COL-DEMO-0001',
  d.distributor_id, d.agreement_id, 'CASH', 'DELIVERED',
  current_date - 14, current_date - 10, 280.00, 28.00, 252.00, 15000.00
from demo_context d
on conflict do nothing;

insert into public.orders (
  id, order_number, distributor_id, commercial_agreement_id, payment_method,
  status, requested_delivery_date, subtotal, discount_total, total,
  credit_limit_snapshot
)
select
  '40000000-0000-4000-8000-000000000002', 'COL-DEMO-0002',
  d.distributor_id, d.agreement_id, 'CREDIT', 'CONFIRMED',
  current_date + 7, 300.00, 30.00, 270.00, 15000.00
from demo_context d
on conflict do nothing;

insert into public.orders (
  id, order_number, distributor_id, commercial_agreement_id, payment_method,
  status, requested_delivery_date, subtotal, discount_total, total,
  credit_limit_snapshot
)
select
  '40000000-0000-4000-8000-000000000003', 'COL-DEMO-0003',
  d.distributor_id, d.agreement_id, 'CREDIT', 'PENDING_CREDIT',
  current_date + 12, 160.00, 16.00, 144.00, 15000.00
from demo_context d
on conflict do nothing;

insert into public.order_items (
  order_id, product_id, sku_snapshot, product_name_snapshot, quantity,
  unit_price, discount_percentage, subtotal, total
)
select o.id, p.id, p.sku, p.name, v.quantity, p.base_price, 10.00,
  p.base_price * v.quantity, round(p.base_price * v.quantity * 0.90, 2)
from (values
  ('40000000-0000-4000-8000-000000000001'::uuid, 'BBB-001', 4),
  ('40000000-0000-4000-8000-000000000001'::uuid, 'NUC-001', 2),
  ('40000000-0000-4000-8000-000000000002'::uuid, 'BBB-001', 3),
  ('40000000-0000-4000-8000-000000000002'::uuid, 'CRA-001', 5),
  ('40000000-0000-4000-8000-000000000003'::uuid, 'NUC-001', 4)
) as v(order_id, sku, quantity)
join public.orders o on o.id = v.order_id
join public.products p on p.sku = v.sku
on conflict do nothing;

insert into public.credit_evaluations (
  order_id, current_debt, available_credit, decision, reason, evaluated_by
)
select
  '40000000-0000-4000-8000-000000000002', 1250.00, 13750.00,
  'APPROVED', 'Pedido demo aprobado', admin_id
from demo_context
on conflict do nothing;

commit;
