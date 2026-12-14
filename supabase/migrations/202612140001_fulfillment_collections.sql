begin;

-- Alcance CUS10-CUS21. Conserva los usuarios existentes y no llama servicios externos.
create extension if not exists pgcrypto;

create sequence if not exists public.dispatch_number_seq;
create sequence if not exists public.invoice_number_seq;

create table if not exists public.dispatches (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null unique references public.orders(id),
 dispatch_number text not null unique default ('DSP-'||lpad(nextval('public.dispatch_number_seq')::text,8,'0')),
 carrier_name text not null check(length(trim(carrier_name)) between 1 and 150),
 scheduled_date date not null,
 status text not null default 'IN_TRANSIT' check(status in ('IN_TRANSIT','DELIVERED')),
 created_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now(),
 delivered_at timestamptz
);

create table if not exists public.shipping_guides (
 id uuid primary key default gen_random_uuid(),
 dispatch_id uuid not null unique references public.dispatches(id),
 guide_number text not null unique,
 validation_code text not null unique,
 validation_status text not null default 'SIMULATED_ACCEPTED' check(validation_status='SIMULATED_ACCEPTED'),
 is_simulated boolean not null default true check(is_simulated),
 issued_by uuid not null references public.profiles(id),
 issued_at timestamptz not null default now()
);

create table if not exists public.invoices (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null unique references public.orders(id),
 dispatch_id uuid not null unique references public.dispatches(id),
 invoice_number text not null unique,
 amount numeric(14,2) not null check(amount>=0),
 due_date date not null,
 status text not null default 'ISSUED' check(status in ('ISSUED','PARTIAL','PAID')),
 validation_code text not null unique,
 validation_status text not null default 'SIMULATED_ACCEPTED' check(validation_status='SIMULATED_ACCEPTED'),
 is_simulated boolean not null default true check(is_simulated),
 issued_by uuid not null references public.profiles(id),
 issued_at timestamptz not null default now()
);

create table if not exists public.payments (
 id uuid primary key default gen_random_uuid(),
 invoice_id uuid not null references public.invoices(id),
 idempotency_key uuid not null unique,
 payment_reference text not null unique,
 amount numeric(14,2) not null check(amount>0),
 payment_method text not null default 'VIRTUAL' check(payment_method='VIRTUAL'),
 status text not null default 'SIMULATED_APPROVED' check(status='SIMULATED_APPROVED'),
 is_simulated boolean not null default true check(is_simulated),
 created_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now()
);

create table if not exists public.credit_notes (
 id uuid primary key default gen_random_uuid(),
 invoice_id uuid not null references public.invoices(id),
 credit_note_number text not null unique,
 amount numeric(14,2) not null check(amount>0),
 reason text not null check(length(trim(reason)) between 1 and 1000),
 validation_code text not null unique,
 validation_status text not null default 'SIMULATED_ACCEPTED' check(validation_status='SIMULATED_ACCEPTED'),
 is_simulated boolean not null default true check(is_simulated),
 issued_by uuid not null references public.profiles(id),
 issued_at timestamptz not null default now()
);

create table if not exists public.collection_notifications (
 id uuid primary key default gen_random_uuid(),
 distributor_id uuid not null references public.distributors(id),
 invoice_id uuid references public.invoices(id),
 channel text not null default 'IN_APP_SIMULATED' check(channel='IN_APP_SIMULATED'),
 message text not null check(length(trim(message)) between 1 and 1000),
 status text not null default 'QUEUED_SIMULATED' check(status='QUEUED_SIMULATED'),
 created_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now()
);

create index if not exists dispatches_status_date on public.dispatches(status,scheduled_date);
create index if not exists invoices_due_date on public.invoices(due_date,status);
create index if not exists payments_invoice on public.payments(invoice_id,created_at desc);
create index if not exists credit_notes_invoice on public.credit_notes(invoice_id,issued_at desc);
create index if not exists collection_notifications_distributor on public.collection_notifications(distributor_id,created_at desc);

insert into public.scopes(code,name,audience) values
 ('dispatch:read','Consultar despacho','INTERNAL'),
 ('dispatch:create','Crear despacho','INTERNAL'),
 ('dispatch:deliver','Registrar entrega','INTERNAL'),
 ('dispatch:read-own','Consultar seguimiento propio','DISTRIBUTOR'),
 ('tax-documents:issue','Emitir guías simuladas','INTERNAL'),
 ('billing:read','Consultar facturas','INTERNAL'),
 ('billing:issue','Emitir facturas simuladas','INTERNAL'),
 ('account:read-own','Consultar estado de cuenta propio','DISTRIBUTOR'),
 ('collections:read','Consultar cobranza','INTERNAL'),
 ('collections:report','Consultar reporte de cobranza','INTERNAL'),
 ('collections:notify','Registrar notificación simulada','INTERNAL'),
 ('payments:register','Registrar pagos virtuales','INTERNAL'),
 ('credit-notes:issue','Emitir notas de crédito simuladas','INTERNAL')
on conflict(code) do update set name=excluded.name,audience=excluded.audience;

insert into public.role_scopes(role_code,scope) values
 ('SALES_ASSISTANT','dispatch:read'),
 ('SALES_ASSISTANT','dispatch:create'),
 ('SALES_ASSISTANT','dispatch:deliver'),
 ('SALES_ASSISTANT','tax-documents:issue'),
 ('ACCOUNTING_ANALYST','dispatch:read'),
 ('ACCOUNTING_ANALYST','billing:read'),
 ('ACCOUNTING_ANALYST','billing:issue'),
 ('ACCOUNTING_ANALYST','collections:read'),
 ('ACCOUNTING_ANALYST','collections:report'),
 ('ACCOUNTING_ANALYST','collections:notify'),
 ('ACCOUNTING_ANALYST','payments:register'),
 ('ACCOUNTING_ANALYST','credit-notes:issue'),
 ('DISTRIBUTOR','dispatch:read-own'),
 ('DISTRIBUTOR','account:read-own')
on conflict(role_code,scope) do nothing;

insert into public.menus(code,title,path,icon,sort_order) values
 ('dispatch','Despacho','/portal/despacho','map',140),
 ('account','Estado de cuenta','/portal/estado-cuenta','credit',150),
 ('collections','Cobranzas','/portal/cobranzas','history',160)
on conflict(code) do update set title=excluded.title,path=excluded.path,icon=excluded.icon,sort_order=excluded.sort_order,active=true;

insert into public.menu_scopes(menu_id,scope)
select m.id,v.scope from (values
 ('dispatch','dispatch:read'),
 ('dispatch','dispatch:read-own'),
 ('account','account:read-own'),
 ('collections','collections:read')
) v(code,scope) join public.menus m on m.code=v.code
on conflict(menu_id,scope) do nothing;

insert into public.role_menus(role_code,menu_id)
select v.role_code,m.id from (values
 ('ADMIN','dispatch'),('ADMIN','account'),('ADMIN','collections'),
 ('SALES_ASSISTANT','dispatch'),
 ('DISTRIBUTOR','account'),
 ('DISTRIBUTOR','dispatch'),
 ('ACCOUNTING_ANALYST','dispatch'),
 ('ACCOUNTING_ANALYST','collections')
) v(role_code,code) join public.menus m on m.code=v.code
on conflict(role_code,menu_id) do nothing;

create or replace function public.create_dispatch(p_actor uuid,p_order uuid,p_carrier text,p_date date) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.orders; d public.dispatches;
begin
 perform public.require_scope(p_actor,'dispatch:create');
 if nullif(trim(p_carrier),'') is null or length(trim(p_carrier))>150 or p_date is null or p_date<current_date then
  raise exception using errcode='22023',message='Transportista y fecha de despacho son obligatorios';
 end if;
 select * into o from public.orders where id=p_order for update;
 if not found then raise exception using errcode='P0002',message='Pedido no encontrado'; end if;
 if o.status<>'PENDING_DISPATCH' then raise exception using errcode='22023',message='El pedido no está pendiente de despacho'; end if;
 insert into public.dispatches(order_id,carrier_name,scheduled_date,created_by)
 values(o.id,trim(p_carrier),p_date,p_actor) returning * into d;
 update public.orders set status='IN_DISPATCH' where id=o.id;
 perform public.audit(p_actor,'CREATE_DISPATCH','dispatches',d.id,null,to_jsonb(d));
 return to_jsonb(d)||jsonb_build_object('order_number',o.order_number);
end $$;

create or replace function public.issue_shipping_guide(p_actor uuid,p_dispatch uuid,p_validation_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.dispatches; g public.shipping_guides; o public.orders;
begin
 perform public.require_scope(p_actor,'tax-documents:issue');
 if p_validation_code is null or p_validation_code not like 'SIM-SUNAT-GUIA-%' then raise exception using errcode='22023',message='Código de validación simulada inválido'; end if;
 select * into d from public.dispatches where id=p_dispatch for update;
 if not found then raise exception using errcode='P0002',message='Despacho no encontrado'; end if;
 select * into g from public.shipping_guides where dispatch_id=d.id;
 if found then return to_jsonb(g); end if;
 if d.status<>'IN_TRANSIT' then raise exception using errcode='22023',message='Solo se emiten guías para despachos en tránsito'; end if;
 select * into o from public.orders where id=d.order_id;
 insert into public.shipping_guides(dispatch_id,guide_number,validation_code,issued_by)
 values(d.id,'SIM-GUIA-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),
        p_validation_code,p_actor)
 returning * into g;
 perform public.audit(p_actor,'ISSUE_SIMULATED_GUIDE','shipping_guides',g.id,null,to_jsonb(g)||jsonb_build_object('order_number',o.order_number));
 return to_jsonb(g);
end $$;

create or replace function public.issue_invoice(p_actor uuid,p_dispatch uuid,p_validation_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.dispatches; o public.orders; i public.invoices;
begin
 perform public.require_scope(p_actor,'billing:issue');
 if p_validation_code is null or p_validation_code not like 'SIM-SUNAT-FACT-%' then raise exception using errcode='22023',message='Código de validación simulada inválido'; end if;
 select * into d from public.dispatches where id=p_dispatch for update;
 if not found then raise exception using errcode='P0002',message='Despacho no encontrado'; end if;
 select * into o from public.orders where id=d.order_id for update;
 select * into i from public.invoices where order_id=o.id;
 if found then return to_jsonb(i); end if;
 if d.status<>'IN_TRANSIT' or not exists(select 1 from public.shipping_guides where dispatch_id=d.id) then
  raise exception using errcode='22023',message='El despacho requiere una guía simulada antes de facturar';
 end if;
 insert into public.invoices(order_id,dispatch_id,invoice_number,amount,due_date,status,validation_code,issued_by)
 values(o.id,d.id,'SIM-F001-'||lpad(nextval('public.invoice_number_seq')::text,8,'0'),o.total,
        current_date+case when o.payment_method='CREDIT' then 30 else 0 end,
        case when o.total=0 then 'PAID' else 'ISSUED' end,
        p_validation_code,p_actor)
 returning * into i;
 perform public.audit(p_actor,'ISSUE_SIMULATED_INVOICE','invoices',i.id,null,to_jsonb(i)||jsonb_build_object('order_number',o.order_number));
 return to_jsonb(i);
end $$;

create or replace function public.confirm_delivery(p_actor uuid,p_dispatch uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.dispatches; o public.orders; before_data jsonb;
begin
 perform public.require_scope(p_actor,'dispatch:deliver');
 select * into d from public.dispatches where id=p_dispatch for update;
 if not found then raise exception using errcode='P0002',message='Despacho no encontrado'; end if;
 if d.status<>'IN_TRANSIT' or not exists(select 1 from public.shipping_guides where dispatch_id=d.id)
    or not exists(select 1 from public.invoices where dispatch_id=d.id) then
  raise exception using errcode='22023',message='Para confirmar entrega se requiere guía y factura simuladas';
 end if;
 select * into o from public.orders where id=d.order_id for update;
 before_data=to_jsonb(d);
 update public.dispatches set status='DELIVERED',delivered_at=now() where id=d.id returning * into d;
 update public.orders set status='DELIVERED' where id=o.id;
 perform public.audit(p_actor,'CONFIRM_DELIVERY','dispatches',d.id,before_data,to_jsonb(d));
 return to_jsonb(d)||jsonb_build_object('order_number',o.order_number,'order_status','DELIVERED');
end $$;

create or replace function public.register_virtual_payment(p_actor uuid,p_invoice uuid,p_amount numeric,p_key uuid,p_payment_reference text) returns jsonb language plpgsql security definer set search_path='' as $$
declare i public.invoices; prior public.payments; p public.payments; balance numeric; paid numeric; credited numeric;
begin
 perform public.require_scope(p_actor,'payments:register');
 if p_amount is null or p_amount<=0 or p_key is null or p_payment_reference is null or p_payment_reference not like 'SIM-PAGO-%' then
  raise exception using errcode='22023',message='El monto y la clave de operación son obligatorios';
 end if;
 select * into i from public.invoices where id=p_invoice for update;
 if not found then raise exception using errcode='P0002',message='Factura no encontrada'; end if;
 select * into prior from public.payments where idempotency_key=p_key;
 if found then
  if prior.invoice_id<>i.id or prior.created_by<>p_actor then raise exception using errcode='22023',message='La clave de operación ya fue utilizada'; end if;
  select coalesce(sum(amount),0) into paid from public.payments where invoice_id=i.id;
  select coalesce(sum(amount),0) into credited from public.credit_notes where invoice_id=i.id;
  return to_jsonb(prior)||jsonb_build_object('balance_due',greatest(i.amount-paid-credited,0));
 end if;
 select coalesce(sum(amount),0) into paid from public.payments where invoice_id=i.id;
 select coalesce(sum(amount),0) into credited from public.credit_notes where invoice_id=i.id;
 balance=i.amount-paid-credited;
 if balance<=0 or p_amount>balance then raise exception using errcode='22023',message='El pago supera el saldo pendiente'; end if;
 insert into public.payments(invoice_id,idempotency_key,payment_reference,amount,created_by)
 values(i.id,p_key,p_payment_reference,p_amount,p_actor)
 returning * into p;
 update public.invoices set status=case when p_amount=balance then 'PAID' else 'PARTIAL' end where id=i.id;
 perform public.audit(p_actor,'REGISTER_SIMULATED_PAYMENT','payments',p.id,null,to_jsonb(p));
 return to_jsonb(p)||jsonb_build_object('balance_due',balance-p_amount);
end $$;

create or replace function public.issue_credit_note(p_actor uuid,p_invoice uuid,p_amount numeric,p_reason text,p_validation_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare i public.invoices; c public.credit_notes; balance numeric; paid numeric; credited numeric;
begin
 perform public.require_scope(p_actor,'credit-notes:issue');
 if p_amount is null or p_amount<=0 or nullif(trim(p_reason),'') is null or length(trim(p_reason))>1000
    or p_validation_code is null or p_validation_code not like 'SIM-SUNAT-NC-%' then
  raise exception using errcode='22023',message='Monto y motivo de la nota de crédito son obligatorios';
 end if;
 select * into i from public.invoices where id=p_invoice for update;
 if not found then raise exception using errcode='P0002',message='Factura no encontrada'; end if;
 select coalesce(sum(amount),0) into paid from public.payments where invoice_id=i.id;
 select coalesce(sum(amount),0) into credited from public.credit_notes where invoice_id=i.id;
 balance=i.amount-paid-credited;
 if balance<=0 or p_amount>balance then raise exception using errcode='22023',message='La nota de crédito supera el saldo pendiente'; end if;
 insert into public.credit_notes(invoice_id,credit_note_number,amount,reason,validation_code,issued_by)
 values(i.id,'SIM-NC-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),p_amount,trim(p_reason),
        p_validation_code,p_actor)
 returning * into c;
 update public.invoices set status=case when p_amount=balance then 'PAID' else 'PARTIAL' end where id=i.id;
 perform public.audit(p_actor,'ISSUE_SIMULATED_CREDIT_NOTE','credit_notes',c.id,null,to_jsonb(c));
 return to_jsonb(c)||jsonb_build_object('balance_due',balance-p_amount);
end $$;

create or replace function public.create_collection_notification(p_actor uuid,p_distributor uuid,p_invoice uuid,p_message text) returns jsonb language plpgsql security definer set search_path='' as $$
declare n public.collection_notifications;
begin
 perform public.require_scope(p_actor,'collections:notify');
 if nullif(trim(p_message),'') is null or length(trim(p_message))>1000 then
  raise exception using errcode='22023',message='El mensaje es obligatorio';
 end if;
 if not exists(select 1 from public.distributors where id=p_distributor and status='ACTIVE') then
  raise exception using errcode='P0002',message='Distribuidor activo no encontrado';
 end if;
 if p_invoice is not null and not exists(select 1 from public.invoices where id=p_invoice and order_id in (select id from public.orders where distributor_id=p_distributor)) then
  raise exception using errcode='22023',message='La factura no corresponde al distribuidor';
 end if;
 insert into public.collection_notifications(distributor_id,invoice_id,message,created_by)
 values(p_distributor,p_invoice,trim(p_message),p_actor) returning * into n;
 perform public.audit(p_actor,'CREATE_SIMULATED_COLLECTION_NOTIFICATION','collection_notifications',n.id,null,to_jsonb(n));
 return to_jsonb(n);
end $$;

create or replace function public.list_dispatch_candidates(p_actor uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 perform public.require_scope(p_actor,'dispatch:read');
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',o.id,'order_number',o.order_number,'total',o.total,'payment_method',o.payment_method,
  'requested_delivery_date',o.requested_delivery_date,'confirmed_delivery_date',o.confirmed_delivery_date,
  'distributor',jsonb_build_object('id',d.id,'business_name',d.business_name,'ruc',d.ruc)
 ) order by o.created_at),'[]'::jsonb) into result
 from public.orders o join public.distributors d on d.id=o.distributor_id
 where o.status='PENDING_DISPATCH';
 return result;
end $$;

create or replace function public.list_dispatches(p_actor uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; own_distributor uuid;
begin
 if public.has_scope(p_actor,'dispatch:read') then own_distributor=null;
 elsif public.has_scope(p_actor,'dispatch:read-own') then
  select id into own_distributor from public.distributors where profile_id=p_actor and status='ACTIVE';
  if own_distributor is null then raise exception using errcode='42501',message='Distribuidor activo requerido'; end if;
 else raise exception using errcode='42501',message='Operación no autorizada';
 end if;
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',x.id,'order_id',x.order_id,'dispatch_number',x.dispatch_number,'carrier_name',x.carrier_name,
  'scheduled_date',x.scheduled_date,'status',x.status,'created_at',x.created_at,'delivered_at',x.delivered_at,
  'order',jsonb_build_object('order_number',x.order_number,'total',x.total,'payment_method',x.payment_method,'status',x.order_status),
  'distributor',jsonb_build_object('business_name',x.business_name,'ruc',x.ruc),
  'guide',x.guide,'invoice',x.invoice
 ) order by x.created_at desc),'[]'::jsonb) into result
 from (
  select dp.*,o.order_number,o.total,o.payment_method,o.status as order_status,dist.business_name,dist.ruc,
   (select to_jsonb(g) from public.shipping_guides g where g.dispatch_id=dp.id) as guide,
   (select to_jsonb(i) from public.invoices i where i.dispatch_id=dp.id) as invoice,
   o.distributor_id
  from public.dispatches dp join public.orders o on o.id=dp.order_id join public.distributors dist on dist.id=o.distributor_id
 ) x
 where own_distributor is null or x.distributor_id=own_distributor;
 return result;
end $$;

create or replace function public.list_invoices(p_actor uuid,p_for_collections boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; own_distributor uuid;
begin
 if p_for_collections then
  if public.has_scope(p_actor,'collections:read') or public.has_scope(p_actor,'billing:read') then own_distributor=null;
  else raise exception using errcode='42501',message='Operación no autorizada';
  end if;
 elsif public.has_scope(p_actor,'billing:read') then own_distributor=null;
 elsif public.has_scope(p_actor,'account:read-own') then
  select id into own_distributor from public.distributors where profile_id=p_actor and status='ACTIVE';
  if own_distributor is null then raise exception using errcode='42501',message='Distribuidor activo requerido'; end if;
 else raise exception using errcode='42501',message='Operación no autorizada';
 end if;
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',q.id,'order_id',q.order_id,'dispatch_id',q.dispatch_id,'invoice_number',q.invoice_number,
  'amount',q.amount,'due_date',q.due_date,'status',q.status,'validation_code',q.validation_code,
  'validation_status',q.validation_status,'is_simulated',q.is_simulated,'issued_at',q.issued_at,
  'paid_amount',q.paid_amount,'credited_amount',q.credited_amount,'balance_due',q.balance_due,
  'is_overdue',q.balance_due>0 and q.due_date<current_date,
  'order',jsonb_build_object('order_number',q.order_number,'payment_method',q.payment_method,'status',q.order_status),
  'distributor',jsonb_build_object('id',q.distributor_id,'business_name',q.business_name,'ruc',q.ruc)
 ) order by q.issued_at desc),'[]'::jsonb) into result
 from (
  select i.*,o.order_number,o.payment_method,o.status as order_status,d.id as distributor_id,d.business_name,d.ruc,
   p.paid_amount,c.credited_amount,greatest(i.amount-p.paid_amount-c.credited_amount,0) as balance_due
  from public.invoices i
  join public.orders o on o.id=i.order_id
  join public.distributors d on d.id=o.distributor_id
  cross join lateral (select coalesce(sum(amount),0) as paid_amount from public.payments where invoice_id=i.id) p
  cross join lateral (select coalesce(sum(amount),0) as credited_amount from public.credit_notes where invoice_id=i.id) c
 ) q
 where (own_distributor is null or q.distributor_id=own_distributor)
   and (not p_for_collections or q.balance_due>0);
 return result;
end $$;

create or replace function public.list_collection_notifications(p_actor uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 perform public.require_scope(p_actor,'collections:read');
 select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc),'[]'::jsonb) into result
 from (
  select n.*,d.business_name,d.ruc
  from public.collection_notifications n join public.distributors d on d.id=n.distributor_id
 ) q;
 return result;
end $$;

create or replace function public.collection_report(p_actor uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 perform public.require_scope(p_actor,'collections:report');
 select jsonb_build_object(
  'invoice_count',count(*),
  'outstanding_amount',coalesce(sum(balance_due),0),
  'overdue_count',count(*) filter(where balance_due>0 and due_date<current_date),
  'overdue_amount',coalesce(sum(balance_due) filter(where balance_due>0 and due_date<current_date),0),
  'paid_amount',coalesce(sum(paid_amount),0),
  'credited_amount',coalesce(sum(credited_amount),0)
 ) into result
 from (
  select i.due_date,p.paid_amount,c.credited_amount,
   greatest(i.amount-p.paid_amount-c.credited_amount,0) as balance_due
  from public.invoices i
  cross join lateral (select coalesce(sum(amount),0) as paid_amount from public.payments where invoice_id=i.id) p
  cross join lateral (select coalesce(sum(amount),0) as credited_amount from public.credit_notes where invoice_id=i.id) c
 ) q;
 return result;
end $$;

create or replace function public.evaluate_credit(p_actor uuid,p_id uuid,p_approve boolean,p_reason text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.distributors; o public.orders; before_data jsonb; used_credit numeric; invoiced_debt numeric; overdue_invoiced_debt numeric; available numeric; item record;
begin
 perform public.require_scope(p_actor,case when p_approve then 'credit:approve' else 'credit:reject' end);
 select d0.* into d from public.distributors d0 join public.orders o0 on o0.distributor_id=d0.id where o0.id=p_id for update of d0;
 if not found then raise exception using errcode='P0002',message='Pedido no encontrado'; end if;
 select * into o from public.orders where id=p_id for update;
 if o.status<>'PENDING_CREDIT' then raise exception using errcode='22023',message='Pedido no pendiente de crédito'; end if;
 before_data=to_jsonb(o);
 select coalesce(sum(total),0) into used_credit from public.orders where distributor_id=d.id and payment_method='CREDIT' and status in ('CONFIRMED','PENDING_DISPATCH','IN_DISPATCH');
 select coalesce(sum(greatest(i.amount-coalesce(p.paid_amount,0)-coalesce(c.credited_amount,0),0)),0) into invoiced_debt
 from public.invoices i join public.orders io on io.id=i.order_id
 left join lateral (select sum(amount) as paid_amount from public.payments where invoice_id=i.id) p on true
 left join lateral (select sum(amount) as credited_amount from public.credit_notes where invoice_id=i.id) c on true
 where io.distributor_id=d.id and io.payment_method='CREDIT' and io.status='DELIVERED';
 select coalesce(sum(greatest(i.amount-coalesce(p.paid_amount,0)-coalesce(c.credited_amount,0),0)),0) into overdue_invoiced_debt
 from public.invoices i join public.orders io on io.id=i.order_id
 left join lateral (select sum(amount) as paid_amount from public.payments where invoice_id=i.id) p on true
 left join lateral (select sum(amount) as credited_amount from public.credit_notes where invoice_id=i.id) c on true
 where io.distributor_id=d.id and io.payment_method='CREDIT' and io.status='DELIVERED' and i.due_date<current_date;
 available=greatest(o.credit_limit_snapshot-d.current_debt-used_credit-invoiced_debt,0);
 if p_approve and (d.status<>'ACTIVE' or d.overdue_debt>0 or overdue_invoiced_debt>0 or o.total>available) then raise exception using errcode='22023',message='Deuda vencida, crédito insuficiente o distribuidor inactivo'; end if;
 if not p_approve and nullif(trim(p_reason),'') is null then raise exception using errcode='22023',message='Motivo de rechazo obligatorio'; end if;
 insert into public.credit_evaluations(order_id,current_debt,available_credit,decision,reason,evaluated_by) values(o.id,d.current_debt,available,case when p_approve then 'APPROVED' else 'REJECTED' end,p_reason,p_actor);
 if not p_approve then
  for item in select * from public.order_items where order_id=o.id order by product_id loop update public.products set stock_simulated=stock_simulated+item.quantity where id=item.product_id; end loop;
 end if;
 update public.orders set status=case when p_approve then 'CONFIRMED' else 'REJECTED' end,rejection_reason=case when not p_approve then p_reason end where id=o.id returning * into o;
 perform public.audit(p_actor,case when p_approve then 'APPROVE_CREDIT' else 'REJECT_CREDIT' end,'orders',o.id,before_data,to_jsonb(o));
 return to_jsonb(o);
end $$;

create or replace function public.credit_context(p_actor uuid,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.orders; d public.distributors; used_credit numeric; invoiced_debt numeric; overdue_invoiced_debt numeric;
begin
 perform public.require_scope(p_actor,'credit:read');
 select * into o from public.orders where id=p_id;
 if not found then raise exception using errcode='P0002',message='Pedido no encontrado'; end if;
 select * into d from public.distributors where id=o.distributor_id;
 select coalesce(sum(total),0) into used_credit from public.orders where distributor_id=d.id and payment_method='CREDIT' and status in ('CONFIRMED','PENDING_DISPATCH','IN_DISPATCH');
 select coalesce(sum(greatest(i.amount-coalesce(p.paid_amount,0)-coalesce(c.credited_amount,0),0)),0) into invoiced_debt
 from public.invoices i join public.orders io on io.id=i.order_id
 left join lateral (select sum(amount) as paid_amount from public.payments where invoice_id=i.id) p on true
 left join lateral (select sum(amount) as credited_amount from public.credit_notes where invoice_id=i.id) c on true
 where io.distributor_id=d.id and io.payment_method='CREDIT' and io.status='DELIVERED';
 select coalesce(sum(greatest(i.amount-coalesce(p.paid_amount,0)-coalesce(c.credited_amount,0),0)),0) into overdue_invoiced_debt
 from public.invoices i join public.orders io on io.id=i.order_id
 left join lateral (select sum(amount) as paid_amount from public.payments where invoice_id=i.id) p on true
 left join lateral (select sum(amount) as credited_amount from public.credit_notes where invoice_id=i.id) c on true
 where io.distributor_id=d.id and io.payment_method='CREDIT' and io.status='DELIVERED' and i.due_date<current_date;
 return jsonb_build_object('order',to_jsonb(o),'current_debt',d.current_debt,'overdue_debt',d.overdue_debt,
  'committed_credit',used_credit,'invoiced_debt',invoiced_debt,'overdue_invoiced_debt',overdue_invoiced_debt,
  'available_credit',greatest(o.credit_limit_snapshot-d.current_debt-used_credit-invoiced_debt,0));
end $$;

create or replace function public.deactivate_distributor(p_actor uuid,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.distributors; old_data jsonb; open_invoices numeric;
begin
 perform public.require_scope(p_actor,'distributors:deactivate');
 select * into d from public.distributors where id=p_id for update;
 if not found then raise exception using errcode='P0002',message='Distribuidor no encontrado'; end if;
 select coalesce(sum(greatest(i.amount-
  (select coalesce(sum(p.amount),0) from public.payments p where p.invoice_id=i.id)-
  (select coalesce(sum(c.amount),0) from public.credit_notes c where c.invoice_id=i.id),0)),0)
 into open_invoices
 from public.invoices i join public.orders o on o.id=i.order_id where o.distributor_id=d.id;
 if d.status<>'ACTIVE' or d.current_debt>0 or open_invoices>0
    or exists(select 1 from public.orders where distributor_id=p_id and status not in ('REJECTED','DELIVERED')) then
  raise exception using errcode='22023',message='La baja requiere distribuidor activo sin deuda ni pedidos en curso';
 end if;
 old_data=to_jsonb(d);
 update public.distributors set status='INACTIVE' where id=p_id returning * into d;
 update public.profiles set status='INACTIVE' where id=d.profile_id;
 perform public.audit(p_actor,'DEACTIVATE','distributors',p_id,old_data,to_jsonb(d));
 return to_jsonb(d);
end $$;

do $$ declare t text; begin
 foreach t in array array['dispatches','shipping_guides','invoices','payments','credit_notes','collection_notifications'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('grant all on public.%I to service_role',t);
 end loop;
end $$;

drop policy if exists dispatches_read on public.dispatches;
create policy dispatches_read on public.dispatches for select to authenticated using(
 public.has_scope(auth.uid(),'dispatch:read') or
 (public.has_scope(auth.uid(),'dispatch:read-own') and exists(
  select 1 from public.orders o join public.distributors d on d.id=o.distributor_id
  where o.id=dispatches.order_id and d.profile_id=auth.uid() and d.status='ACTIVE'
 ))
);
drop policy if exists shipping_guides_read on public.shipping_guides;
create policy shipping_guides_read on public.shipping_guides for select to authenticated using(
 public.has_scope(auth.uid(),'tax-documents:issue') or public.has_scope(auth.uid(),'billing:read') or
 (public.has_scope(auth.uid(),'dispatch:read-own') and exists(
  select 1 from public.dispatches dp join public.orders o on o.id=dp.order_id join public.distributors d on d.id=o.distributor_id
  where dp.id=shipping_guides.dispatch_id and d.profile_id=auth.uid() and d.status='ACTIVE'
 ))
);
drop policy if exists invoices_read on public.invoices;
create policy invoices_read on public.invoices for select to authenticated using(
 public.has_scope(auth.uid(),'billing:read') or
 (public.has_scope(auth.uid(),'account:read-own') and exists(
  select 1 from public.orders o join public.distributors d on d.id=o.distributor_id
  where o.id=invoices.order_id and d.profile_id=auth.uid() and d.status='ACTIVE'
 ))
);
drop policy if exists payments_read on public.payments;
create policy payments_read on public.payments for select to authenticated using(
 public.has_scope(auth.uid(),'billing:read') or
 (public.has_scope(auth.uid(),'account:read-own') and exists(
  select 1 from public.invoices i join public.orders o on o.id=i.order_id join public.distributors d on d.id=o.distributor_id
  where i.id=payments.invoice_id and d.profile_id=auth.uid() and d.status='ACTIVE'
 ))
);
drop policy if exists credit_notes_read on public.credit_notes;
create policy credit_notes_read on public.credit_notes for select to authenticated using(
 public.has_scope(auth.uid(),'billing:read') or
 (public.has_scope(auth.uid(),'account:read-own') and exists(
  select 1 from public.invoices i join public.orders o on o.id=i.order_id join public.distributors d on d.id=o.distributor_id
  where i.id=credit_notes.invoice_id and d.profile_id=auth.uid() and d.status='ACTIVE'
 ))
);
drop policy if exists collection_notifications_read on public.collection_notifications;
create policy collection_notifications_read on public.collection_notifications for select to authenticated using(
 public.has_scope(auth.uid(),'collections:read') or
 (public.has_scope(auth.uid(),'account:read-own') and exists(
  select 1 from public.distributors d where d.id=collection_notifications.distributor_id and d.profile_id=auth.uid() and d.status='ACTIVE'
 ))
);

revoke all on function public.create_dispatch(uuid,uuid,text,date),
 public.issue_shipping_guide(uuid,uuid,text),public.issue_invoice(uuid,uuid,text),public.confirm_delivery(uuid,uuid),
 public.register_virtual_payment(uuid,uuid,numeric,uuid,text),public.issue_credit_note(uuid,uuid,numeric,text,text),
 public.create_collection_notification(uuid,uuid,uuid,text),public.list_dispatch_candidates(uuid),
 public.list_dispatches(uuid),public.list_invoices(uuid,boolean),public.list_collection_notifications(uuid),
 public.collection_report(uuid) from public,anon,authenticated;
grant execute on function public.create_dispatch(uuid,uuid,text,date),
 public.issue_shipping_guide(uuid,uuid,text),public.issue_invoice(uuid,uuid,text),public.confirm_delivery(uuid,uuid),
 public.register_virtual_payment(uuid,uuid,numeric,uuid,text),public.issue_credit_note(uuid,uuid,numeric,text,text),
 public.create_collection_notification(uuid,uuid,uuid,text),public.list_dispatch_candidates(uuid),
 public.list_dispatches(uuid),public.list_invoices(uuid,boolean),public.list_collection_notifications(uuid),
 public.collection_report(uuid) to service_role;
grant usage,select on sequence public.dispatch_number_seq,public.invoice_number_seq to service_role;

revoke all on function public.evaluate_credit(uuid,uuid,boolean,text),public.credit_context(uuid,uuid) from public,anon,authenticated;
grant execute on function public.evaluate_credit(uuid,uuid,boolean,text),public.credit_context(uuid,uuid) to service_role;
revoke all on function public.deactivate_distributor(uuid,uuid) from public,anon,authenticated;
grant execute on function public.deactivate_distributor(uuid,uuid) to service_role;

commit;
