-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.profiles (
  id uuid NOT NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'ACTIVE'::text CHECK (status = ANY (ARRAY['ACTIVE'::text, 'INACTIVE'::text])),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);
CREATE TABLE public.roles (
  code text NOT NULL,
  name text NOT NULL,
  level integer NOT NULL,
  CONSTRAINT roles_pkey PRIMARY KEY (code)
);
CREATE TABLE public.role_scopes (
  role_code text NOT NULL,
  scope text NOT NULL,
  CONSTRAINT role_scopes_pkey PRIMARY KEY (role_code, scope),
  CONSTRAINT role_scopes_role_code_fkey FOREIGN KEY (role_code) REFERENCES public.roles(code),
  CONSTRAINT role_scopes_scope_fkey FOREIGN KEY (scope) REFERENCES public.scopes(code)
);
CREATE TABLE public.profile_roles (
  profile_id uuid NOT NULL,
  role_code text NOT NULL,
  assigned_by uuid,
  assigned_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT profile_roles_pkey PRIMARY KEY (profile_id, role_code),
  CONSTRAINT profile_roles_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.profiles(id),
  CONSTRAINT profile_roles_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id),
  CONSTRAINT profile_roles_role_code_fkey FOREIGN KEY (role_code) REFERENCES public.roles(code)
);
CREATE TABLE public.scopes (
  code text NOT NULL,
  name text NOT NULL,
  audience text NOT NULL CHECK (audience = ANY (ARRAY['INTERNAL'::text, 'DISTRIBUTOR'::text, 'SYSTEM'::text])),
  CONSTRAINT scopes_pkey PRIMARY KEY (code)
);
CREATE TABLE public.menus (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  title text NOT NULL,
  path text NOT NULL UNIQUE CHECK (path ~ '^/portal(/[a-z-]+)*$'::text),
  icon text NOT NULL DEFAULT 'grid'::text CHECK (icon = ANY (ARRAY['grid'::text, 'users'::text, 'store'::text, 'bag'::text, 'credit'::text, 'check'::text, 'settings'::text, 'box'::text, 'map'::text, 'history'::text, 'shield'::text])),
  sort_order integer NOT NULL DEFAULT 0,
  parent_id uuid,
  active boolean NOT NULL DEFAULT true,
  CONSTRAINT menus_pkey PRIMARY KEY (id),
  CONSTRAINT menus_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.menus(id)
);
CREATE TABLE public.role_menus (
  role_code text NOT NULL,
  menu_id uuid NOT NULL,
  CONSTRAINT role_menus_pkey PRIMARY KEY (role_code, menu_id),
  CONSTRAINT role_menus_role_code_fkey FOREIGN KEY (role_code) REFERENCES public.roles(code),
  CONSTRAINT role_menus_menu_id_fkey FOREIGN KEY (menu_id) REFERENCES public.menus(id)
);
CREATE TABLE public.menu_scopes (
  menu_id uuid NOT NULL,
  scope text NOT NULL,
  CONSTRAINT menu_scopes_pkey PRIMARY KEY (menu_id, scope),
  CONSTRAINT menu_scopes_menu_id_fkey FOREIGN KEY (menu_id) REFERENCES public.menus(id),
  CONSTRAINT menu_scopes_scope_fkey FOREIGN KEY (scope) REFERENCES public.scopes(code)
);
CREATE TABLE public.zones (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  CONSTRAINT zones_pkey PRIMARY KEY (id)
);
CREATE TABLE public.distributors (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL UNIQUE,
  ruc text NOT NULL UNIQUE CHECK (ruc ~ '^[0-9]{11}$'::text),
  business_name text NOT NULL,
  address text NOT NULL,
  contact_name text NOT NULL,
  phone text NOT NULL,
  zone_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'ACTIVE'::text CHECK (status = ANY (ARRAY['ACTIVE'::text, 'INACTIVE'::text])),
  current_debt numeric NOT NULL DEFAULT 0 CHECK (current_debt >= 0::numeric),
  overdue_debt numeric NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT distributors_pkey PRIMARY KEY (id),
  CONSTRAINT distributors_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id),
  CONSTRAINT distributors_zone_id_fkey FOREIGN KEY (zone_id) REFERENCES public.zones(id)
);
CREATE TABLE public.catalogs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT ''::text,
  status text NOT NULL DEFAULT 'ACTIVE'::text CHECK (status = ANY (ARRAY['ACTIVE'::text, 'INACTIVE'::text])),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT catalogs_pkey PRIMARY KEY (id)
);
CREATE TABLE public.products (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  sku text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT ''::text,
  category text NOT NULL,
  base_price numeric NOT NULL CHECK (base_price >= 0::numeric),
  stock_simulated integer NOT NULL DEFAULT 0 CHECK (stock_simulated >= 0),
  status text NOT NULL DEFAULT 'ACTIVE'::text CHECK (status = ANY (ARRAY['ACTIVE'::text, 'INACTIVE'::text])),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT products_pkey PRIMARY KEY (id)
);
CREATE TABLE public.catalog_products (
  catalog_id uuid NOT NULL,
  product_id uuid NOT NULL,
  CONSTRAINT catalog_products_pkey PRIMARY KEY (catalog_id, product_id),
  CONSTRAINT catalog_products_catalog_id_fkey FOREIGN KEY (catalog_id) REFERENCES public.catalogs(id),
  CONSTRAINT catalog_products_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id)
);
CREATE TABLE public.commercial_agreements (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  distributor_id uuid NOT NULL,
  payment_method text NOT NULL CHECK (payment_method = ANY (ARRAY['CASH'::text, 'CREDIT'::text])),
  discount_percentage numeric NOT NULL CHECK (discount_percentage >= 0::numeric AND discount_percentage <= 100::numeric),
  credit_limit numeric NOT NULL CHECK (credit_limit >= 0::numeric),
  valid_from date NOT NULL,
  valid_until date,
  status text NOT NULL DEFAULT 'ACTIVE'::text CHECK (status = ANY (ARRAY['DRAFT'::text, 'ACTIVE'::text, 'EXPIRED'::text, 'CANCELLED'::text])),
  created_by uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT commercial_agreements_pkey PRIMARY KEY (id),
  CONSTRAINT commercial_agreements_distributor_id_fkey FOREIGN KEY (distributor_id) REFERENCES public.distributors(id),
  CONSTRAINT commercial_agreements_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.agreement_catalogs (
  agreement_id uuid NOT NULL,
  catalog_id uuid NOT NULL,
  CONSTRAINT agreement_catalogs_pkey PRIMARY KEY (agreement_id, catalog_id),
  CONSTRAINT agreement_catalogs_agreement_id_fkey FOREIGN KEY (agreement_id) REFERENCES public.commercial_agreements(id),
  CONSTRAINT agreement_catalogs_catalog_id_fkey FOREIGN KEY (catalog_id) REFERENCES public.catalogs(id)
);
CREATE TABLE public.orders (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_number text NOT NULL DEFAULT ('COL-'::text || lpad((nextval('order_number_seq'::regclass))::text, 8, '0'::text)) UNIQUE,
  distributor_id uuid NOT NULL,
  commercial_agreement_id uuid NOT NULL,
  payment_method text NOT NULL CHECK (payment_method = ANY (ARRAY['CASH'::text, 'CREDIT'::text])),
  status text NOT NULL CHECK (status = ANY (ARRAY['PENDING_CREDIT'::text, 'CONFIRMED'::text, 'REJECTED'::text, 'PENDING_DISPATCH'::text, 'IN_DISPATCH'::text, 'DELIVERED'::text])),
  requested_delivery_date date NOT NULL,
  confirmed_delivery_date date,
  subtotal numeric NOT NULL CHECK (subtotal >= 0::numeric),
  discount_total numeric NOT NULL CHECK (discount_total >= 0::numeric),
  total numeric NOT NULL,
  credit_limit_snapshot numeric NOT NULL,
  rejection_reason text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT orders_pkey PRIMARY KEY (id),
  CONSTRAINT orders_distributor_id_fkey FOREIGN KEY (distributor_id) REFERENCES public.distributors(id),
  CONSTRAINT orders_commercial_agreement_id_fkey FOREIGN KEY (commercial_agreement_id) REFERENCES public.commercial_agreements(id)
);
CREATE TABLE public.order_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  product_id uuid NOT NULL,
  sku_snapshot text NOT NULL,
  product_name_snapshot text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric NOT NULL,
  discount_percentage numeric NOT NULL,
  subtotal numeric NOT NULL,
  total numeric NOT NULL,
  CONSTRAINT order_items_pkey PRIMARY KEY (id),
  CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id),
  CONSTRAINT order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id)
);
CREATE TABLE public.credit_evaluations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE,
  current_debt numeric NOT NULL,
  available_credit numeric NOT NULL,
  decision text NOT NULL CHECK (decision = ANY (ARRAY['APPROVED'::text, 'REJECTED'::text])),
  reason text,
  evaluated_by uuid NOT NULL,
  evaluated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT credit_evaluations_pkey PRIMARY KEY (id),
  CONSTRAINT credit_evaluations_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id),
  CONSTRAINT credit_evaluations_evaluated_by_fkey FOREIGN KEY (evaluated_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.audit_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  before_data jsonb,
  after_data jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT audit_logs_pkey PRIMARY KEY (id),
  CONSTRAINT audit_logs_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.profiles(id)
);
