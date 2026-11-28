-- Generado con colombina-api/scripts/build-sql.mjs. Ejecutar UNA VEZ en Supabase nuevo.
-- Colombina B2B: ejecutar en un proyecto Supabase nuevo, desde SQL Editor.
begin;
create extension if not exists pgcrypto;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null, email text not null, status text not null default 'ACTIVE' check(status in ('ACTIVE','INACTIVE')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.roles (code text primary key, name text not null, level integer not null);
create table public.role_scopes (role_code text references public.roles(code), scope text not null, primary key(role_code,scope));
create table public.profile_roles (profile_id uuid references public.profiles(id) on delete cascade, role_code text references public.roles(code), assigned_by uuid references public.profiles(id), assigned_at timestamptz not null default now(), primary key(profile_id,role_code));
insert into public.roles values
 ('ADMIN','Administrador General',100),('SALES_EXECUTIVE','Ejecutivo de Ventas',50),('ACCOUNTING_ANALYST','Analista de Contabilidad',50),('SALES_ASSISTANT','Asistente de Ventas',30),('DISTRIBUTOR','Distribuidor',10);
insert into public.role_scopes values
 ('ADMIN','*'),
 ('SALES_EXECUTIVE','distributors:read'),('SALES_EXECUTIVE','distributors:create'),('SALES_EXECUTIVE','distributors:update'),('SALES_EXECUTIVE','distributors:deactivate'),
 ('DISTRIBUTOR','catalog:read'),('DISTRIBUTOR','orders:create'),('DISTRIBUTOR','orders:read-own'),
 ('ACCOUNTING_ANALYST','orders:read'),('ACCOUNTING_ANALYST','credit:read'),('ACCOUNTING_ANALYST','credit:approve'),('ACCOUNTING_ANALYST','credit:reject'),
 ('SALES_ASSISTANT','orders:read'),('SALES_ASSISTANT','orders:formalize');
-- Catálogo de permisos y navegación administrada en base de datos.
create table public.scopes (code text primary key, name text not null, audience text not null check(audience in ('INTERNAL','DISTRIBUTOR','SYSTEM')));
insert into public.scopes values
 ('*','Administración completa','SYSTEM'),
 ('distributors:read','Consultar distribuidores','INTERNAL'),('distributors:create','Registrar distribuidores','INTERNAL'),('distributors:update','Modificar distribuidores y acuerdos','INTERNAL'),('distributors:deactivate','Dar de baja distribuidores','INTERNAL'),
 ('catalog:read','Consultar catálogo propio','DISTRIBUTOR'),('orders:create','Registrar pedidos propios','DISTRIBUTOR'),('orders:read-own','Consultar pedidos propios','DISTRIBUTOR'),
 ('orders:read','Consultar pedidos comerciales','INTERNAL'),('credit:read','Consultar evaluación crediticia','INTERNAL'),('credit:approve','Aprobar crédito','INTERNAL'),('credit:reject','Rechazar crédito','INTERNAL'),('orders:formalize','Formalizar pedidos','INTERNAL');
alter table public.role_scopes add foreign key(scope) references public.scopes(code);
create table public.menus (
 id uuid primary key default gen_random_uuid(), code text not null unique, title text not null,
 path text not null unique check(path ~ '^/portal(/[a-z-]+)*$'), icon text not null default 'grid' check(icon in ('grid','users','store','bag','credit','check','settings','box','map','history','shield')),
 sort_order integer not null default 0, parent_id uuid references public.menus(id), active boolean not null default true, check(parent_id is null or parent_id<>id)
);
create table public.role_menus (role_code text references public.roles(code),menu_id uuid references public.menus(id),primary key(role_code,menu_id));
create table public.menu_scopes (menu_id uuid references public.menus(id),scope text references public.scopes(code),primary key(menu_id,scope));
insert into public.menus(code,title,path,icon,sort_order) values
 ('home','Inicio','/portal','grid',0),('distributors','Distribuidores','/portal/distribuidores','users',10),
 ('catalog','Catálogo','/portal/catalogo','store',20),('new-order','Nuevo pedido','/portal/nuevo-pedido','bag',30),('my-orders','Mis pedidos','/portal/mis-pedidos','bag',40),
 ('orders','Pedidos','/portal/pedidos','bag',50),('credit','Evaluación de crédito','/portal/credito','credit',60),('formalize','Pedidos confirmados','/portal/formalizacion','check',70),
 ('users','Usuarios','/portal/usuarios','users',80),('access','Roles y accesos','/portal/accesos','shield',90),('products','Productos','/portal/productos','box',100),
 ('catalogs','Catálogos comerciales','/portal/catalogos','store',110),('zones','Zonas','/portal/zonas','map',120),('audit','Auditoría','/portal/auditoria','history',130);
insert into public.menu_scopes(menu_id,scope) select m.id,v.scope from (values
 ('distributors','distributors:read'),('catalog','catalog:read'),('new-order','orders:create'),('my-orders','orders:read-own'),('orders','orders:read'),('credit','credit:read'),('formalize','orders:formalize'),
 ('users','*'),('access','*'),('products','*'),('catalogs','*'),('zones','*'),('audit','*')) v(code,scope) join public.menus m on m.code=v.code;
insert into public.role_menus select r.code,m.id from public.roles r cross join public.menus m where m.code='home' or
 (r.code='ADMIN' and m.code not in ('catalog','new-order','my-orders')) or
 (r.code='SALES_EXECUTIVE' and m.code='distributors') or
 (r.code='ACCOUNTING_ANALYST' and m.code in ('orders','credit')) or
 (r.code='SALES_ASSISTANT' and m.code in ('orders','formalize')) or
 (r.code='DISTRIBUTOR' and m.code in ('catalog','new-order','my-orders'));

create table public.zones (id uuid primary key default gen_random_uuid(), name text not null unique);
create table public.distributors (
 id uuid primary key default gen_random_uuid(), profile_id uuid not null unique references public.profiles(id),
 ruc text not null unique check(ruc ~ '^[0-9]{11}$'), business_name text not null, address text not null,
 contact_name text not null, phone text not null, zone_id uuid not null references public.zones(id),
 status text not null default 'ACTIVE' check(status in ('ACTIVE','INACTIVE')),
 current_debt numeric(14,2) not null default 0 check(current_debt>=0), overdue_debt numeric(14,2) not null default 0 check(overdue_debt>=0 and overdue_debt<=current_debt),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.catalogs (id uuid primary key default gen_random_uuid(), name text not null, description text not null default '', status text not null default 'ACTIVE' check(status in ('ACTIVE','INACTIVE')), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.products (
 id uuid primary key default gen_random_uuid(), sku text not null unique, name text not null, description text not null default '', category text not null,
 base_price numeric(14,2) not null check(base_price>=0), stock_simulated integer not null default 0 check(stock_simulated>=0), status text not null default 'ACTIVE' check(status in ('ACTIVE','INACTIVE')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.catalog_products (catalog_id uuid references public.catalogs(id), product_id uuid references public.products(id), primary key(catalog_id,product_id));
create table public.commercial_agreements (
 id uuid primary key default gen_random_uuid(), distributor_id uuid not null references public.distributors(id), payment_method text not null check(payment_method in ('CASH','CREDIT')),
 discount_percentage numeric(5,2) not null check(discount_percentage between 0 and 100), credit_limit numeric(14,2) not null check(credit_limit>=0),
 valid_from date not null, valid_until date check(valid_until>=valid_from), status text not null default 'ACTIVE' check(status in ('DRAFT','ACTIVE','EXPIRED','CANCELLED')),
 created_by uuid not null references public.profiles(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index one_active_agreement on public.commercial_agreements(distributor_id) where status='ACTIVE';
create table public.agreement_catalogs (agreement_id uuid references public.commercial_agreements(id), catalog_id uuid references public.catalogs(id), primary key(agreement_id,catalog_id));
create sequence public.order_number_seq;
create table public.orders (
 id uuid primary key default gen_random_uuid(), order_number text not null unique default ('COL-'||lpad(nextval('public.order_number_seq')::text,8,'0')),
 distributor_id uuid not null references public.distributors(id), commercial_agreement_id uuid not null references public.commercial_agreements(id),
 payment_method text not null check(payment_method in ('CASH','CREDIT')), status text not null check(status in ('PENDING_CREDIT','CONFIRMED','REJECTED','PENDING_DISPATCH','IN_DISPATCH','DELIVERED')),
 requested_delivery_date date not null, confirmed_delivery_date date,
 subtotal numeric(14,2) not null check(subtotal>=0), discount_total numeric(14,2) not null check(discount_total>=0), total numeric(14,2) not null check(total>=0 and total=subtotal-discount_total),
 credit_limit_snapshot numeric(14,2) not null, rejection_reason text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index orders_distributor_date on public.orders(distributor_id,created_at desc);
create index orders_status on public.orders(status);
create table public.order_items (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id), product_id uuid not null references public.products(id),
 sku_snapshot text not null, product_name_snapshot text not null, quantity integer not null check(quantity>0), unit_price numeric(14,2) not null,
 discount_percentage numeric(5,2) not null, subtotal numeric(14,2) not null, total numeric(14,2) not null, unique(order_id,product_id)
);
create table public.credit_evaluations (
 id uuid primary key default gen_random_uuid(), order_id uuid not null unique references public.orders(id), current_debt numeric(14,2) not null,
 available_credit numeric(14,2) not null, decision text not null check(decision in ('APPROVED','REJECTED')), reason text,
 evaluated_by uuid not null references public.profiles(id), evaluated_at timestamptz not null default now()
);
create table public.audit_logs (
 id uuid primary key default gen_random_uuid(), actor_id uuid references public.profiles(id), action text not null, entity_type text not null, entity_id uuid not null,
 before_data jsonb, after_data jsonb, created_at timestamptz not null default now()
);
create index audit_entity on public.audit_logs(entity_type,entity_id,created_at desc);
create function public.touch_updated_at() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=now(); return new; end $$;
do $$ declare t text; begin foreach t in array array['profiles','distributors','commercial_agreements','catalogs','products','orders'] loop execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()',t); end loop; end $$;
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.profiles(id,full_name,email) values(new.id,coalesce(new.raw_user_meta_data->>'full_name','Usuario'),coalesce(new.email,'')); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
-- No se confían roles en user_metadata. Solo el administrador los asigna.
create function public.has_scope(p_actor uuid,p_scope text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p join public.profile_roles pr on pr.profile_id=p.id join public.role_scopes rs on rs.role_code=pr.role_code where p.id=p_actor and p.status='ACTIVE' and rs.scope in ('*',p_scope));
$$;
create function public.require_scope(p_actor uuid,p_scope text) returns void language plpgsql security definer set search_path='' as $$
begin if not public.has_scope(p_actor,p_scope) then raise exception using errcode='42501',message='Operación no autorizada'; end if; end $$;
create function public.audit(p_actor uuid,p_action text,p_entity text,p_id uuid,p_before jsonb,p_after jsonb) returns void language sql set search_path='' as $$
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,before_data,after_data) values(p_actor,p_action,p_entity,p_id,p_before,p_after);
$$;
-- Todas las mutaciones de negocio se ejecutan como una transacción RPC.
create function public.save_distributor(p_actor uuid,p_data jsonb,p_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.distributors; old_data jsonb; a uuid; c uuid; account uuid;
begin
 perform public.require_scope(p_actor,case when p_id is null then 'distributors:create' else 'distributors:update' end);
 if p_id is null then
  account=(p_data->>'profile_id')::uuid;
  perform 1 from public.profiles where id=account and status='ACTIVE' for update;
  if not found then raise exception using errcode='22023',message='Perfil inexistente o inactivo'; end if;
  if exists(select 1 from public.profile_roles where profile_id=account and role_code<>'DISTRIBUTOR') then raise exception using errcode='22023',message='El perfil debe ser exclusivo de distribuidor'; end if;
  insert into public.profile_roles(profile_id,role_code,assigned_by) values(account,'DISTRIBUTOR',p_actor) on conflict do nothing;
  insert into public.distributors(profile_id,ruc,business_name,address,contact_name,phone,zone_id) values(account,p_data->>'ruc',p_data->>'business_name',p_data->>'address',p_data->>'contact_name',p_data->>'phone',(p_data->>'zone_id')::uuid) returning * into d;
 else
  select * into d from public.distributors where id=p_id for update;
  if not found then raise exception using errcode='P0002',message='Distribuidor no encontrado'; end if;
  if d.status<>'ACTIVE' then raise exception using errcode='22023',message='Distribuidor inactivo'; end if;
  old_data=to_jsonb(d);
  update public.distributors set business_name=coalesce(p_data->>'business_name',business_name),address=coalesce(p_data->>'address',address),contact_name=coalesce(p_data->>'contact_name',contact_name),phone=coalesce(p_data->>'phone',phone),zone_id=coalesce((p_data->>'zone_id')::uuid,zone_id) where id=p_id returning * into d;
 end if;
 if p_data ? 'agreement' then
  update public.commercial_agreements set status='EXPIRED' where distributor_id=d.id and status='ACTIVE';
  insert into public.commercial_agreements(distributor_id,payment_method,discount_percentage,credit_limit,valid_from,valid_until,created_by)
  values(d.id,p_data->'agreement'->>'payment_method',(p_data->'agreement'->>'discount_percentage')::numeric,(p_data->'agreement'->>'credit_limit')::numeric,(p_data->'agreement'->>'valid_from')::date,(p_data->'agreement'->>'valid_until')::date,p_actor) returning id into a;
  for c in select jsonb_array_elements_text(p_data->'agreement'->'catalog_ids')::uuid loop
   if not exists(select 1 from public.catalogs where id=c and status='ACTIVE') then raise exception using errcode='22023',message='Catálogo inexistente o inactivo'; end if;
   insert into public.agreement_catalogs values(a,c);
  end loop;
 end if;
 perform public.audit(p_actor,case when p_id is null then 'CREATE' else 'UPDATE' end,'distributors',d.id,old_data,to_jsonb(d)||jsonb_build_object('agreement',p_data->'agreement'));
 return to_jsonb(d);
end $$;
create function public.deactivate_distributor(p_actor uuid,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.distributors; old_data jsonb;
begin
 perform public.require_scope(p_actor,'distributors:deactivate');
 select * into d from public.distributors where id=p_id for update;
 if not found then raise exception using errcode='P0002',message='Distribuidor no encontrado'; end if;
 if d.status<>'ACTIVE' or d.current_debt>0 or exists(select 1 from public.orders where distributor_id=p_id and status not in ('REJECTED','DELIVERED')) then raise exception using errcode='22023',message='La baja requiere distribuidor activo sin deuda ni pedidos en curso'; end if;
 old_data=to_jsonb(d);
 update public.distributors set status='INACTIVE' where id=p_id returning * into d;
 update public.profiles set status='INACTIVE' where id=d.profile_id;
 perform public.audit(p_actor,'DEACTIVATE','distributors',p_id,old_data,to_jsonb(d)); return to_jsonb(d);
end $$;
create function public.get_catalog(p_actor uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.distributors; a public.commercial_agreements; result jsonb;
begin
 perform public.require_scope(p_actor,'catalog:read');
 select * into d from public.distributors where profile_id=p_actor and status='ACTIVE';
 if not found then raise exception using errcode='42501',message='Se requiere distribuidor activo asociado'; end if;
 select * into a from public.commercial_agreements where distributor_id=d.id and status='ACTIVE' and valid_from<=current_date and (valid_until is null or valid_until>=current_date);
 if not found then raise exception using errcode='22023',message='No existe acuerdo vigente'; end if;
 select coalesce(jsonb_agg(to_jsonb(p)||jsonb_build_object('discount_percentage',a.discount_percentage,'final_price',round(p.base_price*(1-a.discount_percentage/100),2)) order by p.name),'[]') into result
 from public.products p where p.status='ACTIVE' and exists(select 1 from public.catalog_products cp join public.catalogs c on c.id=cp.catalog_id join public.agreement_catalogs ac on ac.catalog_id=c.id where cp.product_id=p.id and ac.agreement_id=a.id and c.status='ACTIVE');
 return jsonb_build_object('agreement_id',a.id,'payment_method',a.payment_method,'products',result);
end $$;
create function public.create_order(p_actor uuid,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.distributors; a public.commercial_agreements; o public.orders; p public.products; item jsonb; qty integer; sub numeric; line_total numeric; sum_sub numeric=0; sum_total numeric=0;
begin
 perform public.require_scope(p_actor,'orders:create');
 select * into d from public.distributors where profile_id=p_actor and status='ACTIVE' for update;
 if not found then raise exception using errcode='42501',message='Distribuidor inactivo o no asociado'; end if;
 select * into a from public.commercial_agreements where distributor_id=d.id and status='ACTIVE' and valid_from<=current_date and (valid_until is null or valid_until>=current_date);
 if not found then raise exception using errcode='22023',message='No existe acuerdo vigente'; end if;
 if p_data->>'payment_method' not in ('CASH','CREDIT') or (p_data->>'payment_method'='CREDIT' and a.payment_method<>'CREDIT') then raise exception using errcode='22023',message='Modalidad no habilitada por acuerdo'; end if;
 if (p_data->>'requested_delivery_date')::date<current_date then raise exception using errcode='22023',message='Fecha de entrega pasada'; end if;
 if jsonb_array_length(p_data->'items')<1 or jsonb_array_length(p_data->'items')>100 then raise exception using errcode='22023',message='Pedido debe contener de 1 a 100 productos'; end if;
 if (select count(*)<>count(distinct x->>'product_id') from jsonb_array_elements(p_data->'items') x) then raise exception using errcode='22023',message='Productos duplicados'; end if;
 insert into public.orders(distributor_id,commercial_agreement_id,payment_method,status,requested_delivery_date,subtotal,discount_total,total,credit_limit_snapshot)
 values(d.id,a.id,p_data->>'payment_method',case when p_data->>'payment_method'='CASH' then 'CONFIRMED' else 'PENDING_CREDIT' end,(p_data->>'requested_delivery_date')::date,0,0,0,a.credit_limit) returning * into o;
 -- Orden consistente de bloqueos evita interbloqueos entre pedidos.
 for item in select value from jsonb_array_elements(p_data->'items') order by value->>'product_id' loop
  qty=(item->>'quantity')::integer;
  select * into p from public.products where id=(item->>'product_id')::uuid and status='ACTIVE' for update;
  if not found or qty is null or qty<=0 then raise exception using errcode='22023',message='Producto o cantidad inválida'; end if;
  if not exists(select 1 from public.catalog_products cp join public.catalogs c on c.id=cp.catalog_id join public.agreement_catalogs ac on ac.catalog_id=c.id where cp.product_id=p.id and ac.agreement_id=a.id and c.status='ACTIVE') then raise exception using errcode='42501',message='Producto fuera del catálogo'; end if;
  if p.stock_simulated<qty then raise exception using errcode='22023',message='Stock insuficiente: '||p.sku; end if;
  sub=round(p.base_price*qty,2); line_total=round(sub*(1-a.discount_percentage/100),2);
  insert into public.order_items(order_id,product_id,sku_snapshot,product_name_snapshot,quantity,unit_price,discount_percentage,subtotal,total) values(o.id,p.id,p.sku,p.name,qty,p.base_price,a.discount_percentage,sub,line_total);
  -- Reserva temprana: contado y crédito. El rechazo restituye el stock.
  update public.products set stock_simulated=stock_simulated-qty where id=p.id;
  sum_sub=sum_sub+sub; sum_total=sum_total+line_total;
 end loop;
 update public.orders set subtotal=sum_sub,discount_total=sum_sub-sum_total,total=sum_total where id=o.id returning * into o;
 perform public.audit(p_actor,'CREATE','orders',o.id,null,to_jsonb(o)); return to_jsonb(o);
end $$;
create function public.evaluate_credit(p_actor uuid,p_id uuid,p_approve boolean,p_reason text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.distributors; o public.orders; before_data jsonb; used_credit numeric; available numeric; item record;
begin
 perform public.require_scope(p_actor,case when p_approve then 'credit:approve' else 'credit:reject' end);
 -- Distribuidor antes que pedido: mismo orden que creación/baja.
 select d0.* into d from public.distributors d0 join public.orders o0 on o0.distributor_id=d0.id where o0.id=p_id for update of d0;
 if not found then raise exception using errcode='P0002',message='Pedido no encontrado'; end if;
 select * into o from public.orders where id=p_id for update;
 if o.status<>'PENDING_CREDIT' then raise exception using errcode='22023',message='Pedido no pendiente de crédito'; end if;
 before_data=to_jsonb(o);
 select coalesce(sum(total),0) into used_credit from public.orders where distributor_id=d.id and payment_method='CREDIT' and status in ('CONFIRMED','PENDING_DISPATCH','IN_DISPATCH');
 available=greatest(o.credit_limit_snapshot-d.current_debt-used_credit,0);
 if p_approve and (d.status<>'ACTIVE' or d.overdue_debt>0 or o.total>available) then raise exception using errcode='22023',message='Deuda vencida, crédito insuficiente o distribuidor inactivo'; end if;
 if not p_approve and nullif(trim(p_reason),'') is null then raise exception using errcode='22023',message='Motivo de rechazo obligatorio'; end if;
 insert into public.credit_evaluations(order_id,current_debt,available_credit,decision,reason,evaluated_by) values(o.id,d.current_debt,available,case when p_approve then 'APPROVED' else 'REJECTED' end,p_reason,p_actor);
 if not p_approve then
  for item in select * from public.order_items where order_id=o.id order by product_id loop update public.products set stock_simulated=stock_simulated+item.quantity where id=item.product_id; end loop;
 end if;
 update public.orders set status=case when p_approve then 'CONFIRMED' else 'REJECTED' end,rejection_reason=case when not p_approve then p_reason end where id=o.id returning * into o;
 perform public.audit(p_actor,case when p_approve then 'APPROVE_CREDIT' else 'REJECT_CREDIT' end,'orders',o.id,before_data,to_jsonb(o)); return to_jsonb(o);
end $$;
create function public.formalize_order(p_actor uuid,p_id uuid,p_date date) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.orders; before_data jsonb;
begin
 perform public.require_scope(p_actor,'orders:formalize');
 select * into o from public.orders where id=p_id for update;
 if not found then raise exception using errcode='P0002',message='Pedido no encontrado'; end if;
 if o.status<>'CONFIRMED' or p_date is null or p_date<current_date then raise exception using errcode='22023',message='Requiere pedido confirmado y fecha válida'; end if;
 before_data=to_jsonb(o);
 update public.orders set status='PENDING_DISPATCH',confirmed_delivery_date=p_date where id=p_id returning * into o;
 perform public.audit(p_actor,'FORMALIZE','orders',p_id,before_data,to_jsonb(o)); return to_jsonb(o);
end $$;
create function public.credit_context(p_actor uuid,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.orders; d public.distributors; used_credit numeric;
begin
 perform public.require_scope(p_actor,'credit:read');
 select * into o from public.orders where id=p_id;
 if not found then raise exception using errcode='P0002',message='Pedido no encontrado'; end if;
 select * into d from public.distributors where id=o.distributor_id;
 select coalesce(sum(total),0) into used_credit from public.orders where distributor_id=d.id and payment_method='CREDIT' and status in ('CONFIRMED','PENDING_DISPATCH','IN_DISPATCH');
 return jsonb_build_object('order',to_jsonb(o),'current_debt',d.current_debt,'overdue_debt',d.overdue_debt,'committed_credit',used_credit,'available_credit',greatest(o.credit_limit_snapshot-d.current_debt-used_credit,0));
end $$;
create function public.configure_profile(p_actor uuid,p_id uuid,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.profiles; old_data jsonb; r text;
begin
 -- Serializa cambios de roles para evitar que dos administradores se retiren permisos entre sí.
 perform pg_catalog.pg_advisory_xact_lock(826114);
 perform public.require_scope(p_actor,'*');
 select * into p from public.profiles where id=p_id for update;
 if not found then raise exception using errcode='P0002',message='Perfil no encontrado'; end if;
 if p_actor=p_id and (p_data ? 'roles' or p_data->>'status'='INACTIVE') then raise exception using errcode='22023',message='No puedes retirar tus propios permisos administrativos'; end if;
 if exists(select 1 from public.distributors where profile_id=p_id) and (p_data ? 'roles' or p_data ? 'status') then raise exception using errcode='22023',message='El acceso del distribuidor se administra mediante su baja'; end if;
 old_data=to_jsonb(p)||jsonb_build_object('roles',(select jsonb_agg(role_code) from public.profile_roles where profile_id=p_id));
 if p_data ? 'roles' then
  if jsonb_array_length(p_data->'roles')<1 or (p_data->'roles' ? 'DISTRIBUTOR' and jsonb_array_length(p_data->'roles')<>1) then raise exception using errcode='22023',message='Roles incompatibles'; end if;
  delete from public.profile_roles where profile_id=p_id;
  for r in select jsonb_array_elements_text(p_data->'roles') loop insert into public.profile_roles(profile_id,role_code,assigned_by) values(p_id,r,p_actor); end loop;
 end if;
 update public.profiles set full_name=coalesce(p_data->>'full_name',full_name),status=coalesce(p_data->>'status',status) where id=p_id returning * into p;
 perform public.audit(p_actor,'CONFIGURE','profiles',p_id,old_data,to_jsonb(p)||jsonb_build_object('roles',p_data->'roles')); return to_jsonb(p);
end $$;
create function public.save_resource(p_actor uuid,p_resource text,p_data jsonb,p_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare before_data jsonb; after_data jsonb; v_id uuid=coalesce(p_id,gen_random_uuid());
begin
 perform public.require_scope(p_actor,'*');
 if p_resource not in ('products','catalogs','zones') then raise exception using errcode='22023',message='Recurso inválido'; end if;
 if p_id is not null then
  execute format('select to_jsonb(t) from public.%I t where id=$1 for update',p_resource) into before_data using p_id;
  if before_data is null then raise exception using errcode='P0002',message='Registro no encontrado'; end if;
 end if;
 if p_resource='products' then
  if p_id is null then
   insert into public.products(id,sku,name,description,category,base_price,stock_simulated,status) values(v_id,p_data->>'sku',p_data->>'name',coalesce(p_data->>'description',''),p_data->>'category',(p_data->>'base_price')::numeric,(p_data->>'stock_simulated')::integer,coalesce(p_data->>'status','ACTIVE'));
  else
   update public.products set sku=coalesce(p_data->>'sku',sku),name=coalesce(p_data->>'name',name),description=coalesce(p_data->>'description',description),category=coalesce(p_data->>'category',category),base_price=coalesce((p_data->>'base_price')::numeric,base_price),stock_simulated=coalesce((p_data->>'stock_simulated')::integer,stock_simulated),status=coalesce(p_data->>'status',status) where id=p_id;
  end if;
 elsif p_resource='catalogs' then
  if p_id is null then insert into public.catalogs(id,name,description,status) values(v_id,p_data->>'name',coalesce(p_data->>'description',''),coalesce(p_data->>'status','ACTIVE'));
  else update public.catalogs set name=coalesce(p_data->>'name',name),description=coalesce(p_data->>'description',description),status=coalesce(p_data->>'status',status) where id=p_id; end if;
 else
  if p_id is null then insert into public.zones(id,name) values(v_id,p_data->>'name');
  else update public.zones set name=coalesce(p_data->>'name',name) where id=p_id; end if;
 end if;
 execute format('select to_jsonb(t) from public.%I t where id=$1',p_resource) into after_data using v_id;
 perform public.audit(p_actor,case when p_id is null then 'CREATE' else 'UPDATE' end,p_resource,v_id,before_data,after_data); return after_data;
end $$;
create function public.set_catalog_products(p_actor uuid,p_id uuid,p_products uuid[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare old_data jsonb;
begin
 perform public.require_scope(p_actor,'*');
 perform 1 from public.catalogs where id=p_id for update;
 if not found then raise exception using errcode='P0002',message='Catálogo no encontrado'; end if;
 select jsonb_agg(product_id) into old_data from public.catalog_products where catalog_id=p_id;
 delete from public.catalog_products where catalog_id=p_id;
 insert into public.catalog_products(catalog_id,product_id) select p_id,unnest(p_products);
 perform public.audit(p_actor,'SET_PRODUCTS','catalogs',p_id,old_data,to_jsonb(p_products)); return to_jsonb(p_products);
end $$;
create function public.set_simulated_finances(p_actor uuid,p_id uuid,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.distributors; old_data jsonb;
begin
 perform public.require_scope(p_actor,'*');
 select * into d from public.distributors where id=p_id for update;
 if not found then raise exception using errcode='P0002',message='Distribuidor no encontrado'; end if;
 if d.status<>'ACTIVE' then raise exception using errcode='22023',message='Distribuidor inactivo'; end if;
 old_data=to_jsonb(d);
 update public.distributors set current_debt=(p_data->>'current_debt')::numeric,overdue_debt=(p_data->>'overdue_debt')::numeric where id=p_id returning * into d;
 perform public.audit(p_actor,'SIMULATE_FINANCES','distributors',p_id,old_data,to_jsonb(d)); return to_jsonb(d);
end $$;
revoke all on function public.credit_context(uuid,uuid),public.configure_profile(uuid,uuid,jsonb),public.save_resource(uuid,text,jsonb,uuid),public.set_catalog_products(uuid,uuid,uuid[]),public.set_simulated_finances(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.credit_context(uuid,uuid),public.configure_profile(uuid,uuid,jsonb),public.save_resource(uuid,text,jsonb,uuid),public.set_catalog_products(uuid,uuid,uuid[]),public.set_simulated_finances(uuid,uuid,jsonb) to service_role;

create function public.get_navigation(p_actor uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if not exists(select 1 from public.profiles where id=p_actor and status='ACTIVE') then raise exception using errcode='42501',message='Perfil inactivo'; end if;
 select coalesce(jsonb_agg(to_jsonb(m) order by m.sort_order,m.title),'[]') into result from public.menus m
 where m.active and exists(select 1 from public.role_menus rm join public.profile_roles pr on pr.role_code=rm.role_code where rm.menu_id=m.id and pr.profile_id=p_actor)
 and (not exists(select 1 from public.menu_scopes ms where ms.menu_id=m.id) or exists(select 1 from public.menu_scopes ms where ms.menu_id=m.id and public.has_scope(p_actor,ms.scope)));
 return result;
end $$;
create function public.configure_role_access(p_actor uuid,p_role text,p_scopes text[],p_menus uuid[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare before_data jsonb; after_data jsonb;
begin
 perform pg_catalog.pg_advisory_xact_lock(826114);
 perform public.require_scope(p_actor,'*');
 if p_role='ADMIN' then raise exception using errcode='22023',message='El acceso del administrador es fijo para conservar la administración'; end if;
 perform 1 from public.roles where code=p_role for update;
 if not found then raise exception using errcode='P0002',message='Rol no encontrado'; end if;
 if p_scopes is null or p_menus is null then raise exception using errcode='22023',message='Matriz incompleta'; end if;
 if exists(select 1 from unnest(p_scopes) s left join public.scopes sc on sc.code=s where sc.code is null or sc.audience<>case when p_role='DISTRIBUTOR' then 'DISTRIBUTOR' else 'INTERNAL' end) then raise exception using errcode='22023',message='Permisos incompatibles con el tipo de rol'; end if;
 if ((p_scopes && array['credit:read','orders:formalize']) and not ('orders:read'=any(p_scopes))) or
    ((p_scopes && array['credit:approve','credit:reject']) and not ('credit:read'=any(p_scopes))) or
    ((p_scopes && array['distributors:create','distributors:update','distributors:deactivate']) and not ('distributors:read'=any(p_scopes))) or
    ('orders:create'=any(p_scopes) and not (array['catalog:read','orders:read-own'] <@ p_scopes)) then
  raise exception using errcode='22023',message='Los permisos de operación requieren sus permisos de consulta asociados';
 end if;
 if not exists(select 1 from public.menus where code='home' and id=any(p_menus)) then raise exception using errcode='22023',message='El menú Inicio es obligatorio'; end if;
 if exists(select 1 from unnest(p_menus) mid left join public.menus m on m.id=mid where m.id is null or (exists(select 1 from public.menu_scopes ms where ms.menu_id=m.id) and not exists(select 1 from public.menu_scopes ms where ms.menu_id=m.id and ms.scope=any(p_scopes)))) then raise exception using errcode='22023',message='Un menú seleccionado requiere un permiso no asignado'; end if;
 select jsonb_build_object('role',p_role,'scopes',(select jsonb_agg(scope order by scope) from public.role_scopes where role_code=p_role),'menus',(select jsonb_agg(menu_id order by menu_id) from public.role_menus where role_code=p_role)) into before_data;
 delete from public.role_scopes where role_code=p_role;
 insert into public.role_scopes select p_role,s from (select distinct unnest(p_scopes) s) q;
 delete from public.role_menus where role_code=p_role;
 insert into public.role_menus select p_role,m from (select distinct unnest(p_menus) m) q;
 after_data=jsonb_build_object('role',p_role,'scopes',p_scopes,'menus',p_menus);
 perform public.audit(p_actor,'CONFIGURE_ACCESS','roles',(select id from public.menus where code='access'),before_data,after_data);
 return after_data;
end $$;
create function public.configure_menu(p_actor uuid,p_id uuid,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.menus; before_data jsonb;
begin
 perform public.require_scope(p_actor,'*');
 select * into m from public.menus where id=p_id for update;
 if not found then raise exception using errcode='P0002',message='Menú no encontrado'; end if;
 if m.code in ('home','access') and p_data->>'active'='false' then raise exception using errcode='22023',message='Inicio y Roles y accesos deben permanecer activos'; end if;
 before_data=to_jsonb(m);
 update public.menus set title=coalesce(p_data->>'title',title),icon=coalesce(p_data->>'icon',icon),sort_order=coalesce((p_data->>'sort_order')::integer,sort_order),active=coalesce((p_data->>'active')::boolean,active) where id=p_id returning * into m;
 perform public.audit(p_actor,'CONFIGURE_MENU','menus',p_id,before_data,to_jsonb(m));return to_jsonb(m);
end $$;
revoke all on function public.get_navigation(uuid),public.configure_role_access(uuid,text,text[],uuid[]),public.configure_menu(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.get_navigation(uuid),public.configure_role_access(uuid,text,text[],uuid[]),public.configure_menu(uuid,uuid,jsonb) to service_role;

-- RLS: acceso de lectura acotado; las escrituras solo pasan por Express/RPC service_role.
do $$ declare t text; begin foreach t in array array['scopes','menus','role_menus','menu_scopes','profiles','roles','role_scopes','profile_roles','zones','distributors','catalogs','products','catalog_products','commercial_agreements','agreement_catalogs','orders','order_items','credit_evaluations','audit_logs'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('grant all on public.%I to service_role',t);
 end loop; end $$;
create policy scopes_admin_read on public.scopes for select to authenticated using(public.has_scope(auth.uid(),'*'));
create policy menus_admin_read on public.menus for select to authenticated using(public.has_scope(auth.uid(),'*'));
create policy role_menus_admin_read on public.role_menus for select to authenticated using(public.has_scope(auth.uid(),'*'));
create policy menu_scopes_admin_read on public.menu_scopes for select to authenticated using(public.has_scope(auth.uid(),'*'));
create policy profile_read on public.profiles for select to authenticated using(id=auth.uid() or public.has_scope(auth.uid(),'*'));
create policy role_read on public.roles for select to authenticated using(public.has_scope(auth.uid(),'*'));
create policy scopes_read on public.role_scopes for select to authenticated using(public.has_scope(auth.uid(),'*'));
create policy assignments_read on public.profile_roles for select to authenticated using(profile_id=auth.uid() or public.has_scope(auth.uid(),'*'));
create policy zones_read on public.zones for select to authenticated using(exists(select 1 from public.profiles where id=auth.uid() and status='ACTIVE'));
create policy distributor_read on public.distributors for select to authenticated using(public.has_scope(auth.uid(),'distributors:read') or (profile_id=auth.uid() and status='ACTIVE' and public.has_scope(auth.uid(),'orders:read-own')));
create policy orders_read on public.orders for select to authenticated using(public.has_scope(auth.uid(),'orders:read') or (public.has_scope(auth.uid(),'orders:read-own') and distributor_id in (select id from public.distributors where profile_id=auth.uid() and status='ACTIVE')));
create policy items_read on public.order_items for select to authenticated using(exists(select 1 from public.orders where id=order_id));
create policy agreements_read on public.commercial_agreements for select to authenticated using(public.has_scope(auth.uid(),'distributors:read') or distributor_id in (select id from public.distributors where profile_id=auth.uid() and status='ACTIVE'));
create policy evaluations_read on public.credit_evaluations for select to authenticated using(public.has_scope(auth.uid(),'credit:read'));
create policy audit_read on public.audit_logs for select to authenticated using(public.has_scope(auth.uid(),'*'));
-- Catálogos y productos se consultan por API, evitando revelar productos no pactados.
revoke all on function public.has_scope(uuid,text),public.require_scope(uuid,text),public.audit(uuid,text,text,uuid,jsonb,jsonb),public.save_distributor(uuid,jsonb,uuid),public.deactivate_distributor(uuid,uuid),public.get_catalog(uuid),public.create_order(uuid,jsonb),public.evaluate_credit(uuid,uuid,boolean,text),public.formalize_order(uuid,uuid,date),public.handle_new_user(),public.touch_updated_at() from public,anon,authenticated;
grant execute on function public.has_scope(uuid,text) to authenticated,service_role;
grant execute on function public.save_distributor(uuid,jsonb,uuid),public.deactivate_distributor(uuid,uuid),public.get_catalog(uuid),public.create_order(uuid,jsonb),public.evaluate_credit(uuid,uuid,boolean,text),public.formalize_order(uuid,uuid,date) to service_role;
grant usage,select on sequence public.order_number_seq to service_role;
alter function public.create_order(uuid,jsonb) set timezone='America/Lima';
alter function public.get_catalog(uuid) set timezone='America/Lima';
alter function public.formalize_order(uuid,uuid,date) set timezone='America/Lima';
commit;

-- Datos académicos; ejecutar después de la migración. Reejecutable.
begin;
insert into public.zones(id,name) values
 ('10000000-0000-4000-8000-000000000001','Norte'),('10000000-0000-4000-8000-000000000002','Norte Chico'),
 ('10000000-0000-4000-8000-000000000003','Sur'),('10000000-0000-4000-8000-000000000004','Centro'),('10000000-0000-4000-8000-000000000005','Selva') on conflict do nothing;
insert into public.catalogs(id,name,description) values('20000000-0000-4000-8000-000000000001','Portafolio general','Catálogo académico Colombina') on conflict do nothing;
insert into public.products(id,sku,name,description,category,base_price,stock_simulated) values
 ('30000000-0000-4000-8000-000000000001','BBB-001','Bon Bon Bum','Caja de paletas con chicle','Confitería',50.00,1000),
 ('30000000-0000-4000-8000-000000000002','NUC-001','Nucita','Caja de crema de chocolate y vainilla','Chocolatería',40.00,500),
 ('30000000-0000-4000-8000-000000000003','CRA-001','Crakeñas','Caja de galletas saladas','Galletas',30.00,800) on conflict do nothing;
insert into public.catalog_products(catalog_id,product_id) select '20000000-0000-4000-8000-000000000001',id from public.products where id in ('30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003') on conflict do nothing;
commit;
