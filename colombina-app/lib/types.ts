export interface Profile {
  id: string;
  full_name: string;
  email: string;
  roles: string[];
  scopes: string[];
  level: number;
}
export interface Menu {
  id: string;
  code: string;
  title: string;
  path: string;
  icon: string;
  sort_order: number;
  active: boolean;
  menu_scopes?: { scope: string }[];
}
export interface Role {
  code: string;
  name: string;
  level: number;
  role_scopes: { scope: string }[];
  role_menus: { menu_id: string }[];
}
export interface Scope {
  code: string;
  name: string;
  audience: "INTERNAL" | "DISTRIBUTOR" | "SYSTEM";
}
export interface AccessModel {
  roles: Role[];
  scopes: Scope[];
  menus: Menu[];
}
export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  category: string;
  base_price: number;
  stock_simulated: number;
  status: string;
  discount_percentage?: number;
  final_price?: number;
}
export interface Catalog {
  id: string;
  name: string;
  description: string;
  status: string;
}
export interface Zone {
  id: string;
  name: string;
}
export interface Agreement {
  id: string;
  payment_method: "CASH" | "CREDIT";
  discount_percentage: number;
  credit_limit: number;
  valid_from: string;
  valid_until: string | null;
  status: string;
  agreement_catalogs: { catalog_id: string }[];
}
export interface Distributor {
  id: string;
  profile_id: string;
  ruc: string;
  business_name: string;
  address: string;
  contact_name: string;
  phone: string;
  zone_id: string;
  status: string;
  current_debt: number;
  overdue_debt: number;
  zones?: { name: string };
  commercial_agreements?: Agreement[];
}
export interface OrderItem {
  id: string;
  product_name_snapshot: string;
  sku_snapshot: string;
  quantity: number;
  unit_price: number;
  discount_percentage: number;
  subtotal: number;
  total: number;
}
export interface Order {
  id: string;
  order_number: string;
  distributor_id: string;
  status: string;
  payment_method: string;
  subtotal: number;
  discount_total: number;
  total: number;
  requested_delivery_date: string;
  confirmed_delivery_date: string | null;
  created_at: string;
  rejection_reason?: string;
  order_items?: OrderItem[];
  distributors?: { business_name: string; ruc: string };
}
export interface User {
  id: string;
  full_name: string;
  email: string;
  status: string;
  profile_roles: { role_code: string }[];
}
export interface Envelope<T> {
  data: T;
  meta?: { page: number; limit: number; total: number };
}
export const can = (p: Profile, scope: string) =>
  p.scopes.includes("*") || p.scopes.includes(scope);
export const money = (value: number | string = 0) =>
  new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(
    Number(value),
  );
export const day = (value: string | null | undefined) =>
  value
    ? new Intl.DateTimeFormat("es-PE", {
        dateStyle: "medium",
        timeZone: "America/Lima",
      }).format(
        new Date(value.length === 10 ? value + "T12:00:00-05:00" : value),
      )
    : "—";
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const statusLabels: Record<string, string> = {
  ACTIVE: "Activo",
  INACTIVE: "Inactivo",
  PENDING_CREDIT: "Por evaluar",
  CONFIRMED: "Confirmado",
  REJECTED: "Rechazado",
  PENDING_DISPATCH: "Por despachar",
  IN_DISPATCH: "En despacho",
  DELIVERED: "Entregado",
  IN_TRANSIT: "En tránsito",
  EXPIRED: "Vencido",
  CANCELLED: "Cancelado",
  DRAFT: "Borrador",
  ISSUED: "Emitido",
  PARTIAL: "Parcial",
  PAID: "Pagado",
  SIMULATED_ACCEPTED: "Aceptado (simulado)",
  SIMULATED_APPROVED: "Aprobado (simulado)",
  QUEUED_SIMULATED: "Registrado (simulado)",
};
export const roleLabels: Record<string, string> = {
  ADMIN: "Administrador",
  SALES_EXECUTIVE: "Ejecutivo de Ventas",
  ACCOUNTING_ANALYST: "Analista de Contabilidad",
  SALES_ASSISTANT: "Asistente de Ventas",
  DISTRIBUTOR: "Distribuidor",
};
