"use client";
import Link from "next/link";
import { useApi } from "@/lib/api";
import {
  can,
  day,
  money,
  type Menu,
  type Order,
  type Profile,
  type Distributor,
} from "@/lib/types";
import { Icon } from "../icons";
import { Badge, Empty, Heading, Loading, Notice, Table } from "../ui";
export function Dashboard({
  profile,
  menus,
}: {
  profile: Profile;
  menus: Menu[];
}) {
  const readsOrders =
    can(profile, "orders:read") || can(profile, "orders:read-own");
  const readsDistributors = can(profile, "distributors:read");
  const orders = useApi<Order[]>(readsOrders ? "orders?limit=5" : null);
  const distributors = useApi<Distributor[]>(
    readsDistributors ? "distributors?limit=5" : null,
  );
  const pending = useApi<Order[]>(
    readsOrders ? "orders?status=PENDING_CREDIT&limit=1" : null,
  );
  const confirmed = useApi<Order[]>(
    readsOrders ? "orders?status=CONFIRMED&limit=1" : null,
  );
  const greeting = new Date().getHours() < 12 ? "Buenos días" : "Bienvenido";
  return (
    <>
      <Heading
        eyebrow="TU ESPACIO DE TRABAJO"
        title={`${greeting}, ${profile.full_name.split(" ")[0]}`}
        description="Todo listo para seguir haciendo crecer nuestras relaciones comerciales."
      />
      <div className="welcome-banner">
        <div>
          <span className="eyebrow">SIEMPRE CONECTADOS</span>
          <h2>
            Un buen negocio empieza
            <br />
            con una buena relación.
          </h2>
          <p>Gestiona tu actividad comercial desde un solo lugar.</p>
        </div>
        <div className="banner-art" aria-hidden="true">
          <Icon name="bag" size={100} />
          <span className="banner-circle" />
        </div>
      </div>
      <div className="stat-grid">
        {readsOrders && (
          <>
            <Stat
              label={
                can(profile, "orders:read")
                  ? "Pedidos registrados"
                  : "Mis pedidos"
              }
              value={orders.data?.meta?.total}
              icon="bag"
            />
            <Stat
              label="Pendientes de crédito"
              value={pending.data?.meta?.total}
              icon="credit"
            />
            <Stat
              label="Pedidos confirmados"
              value={confirmed.data?.meta?.total}
              icon="check"
            />
          </>
        )}
        {readsDistributors && (
          <Stat
            label="Distribuidores registrados"
            value={distributors.data?.meta?.total}
            icon="users"
          />
        )}
      </div>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Accesos rápidos</h2>
            <p>Las herramientas disponibles para tu trabajo.</p>
          </div>
        </div>
        <div className="quick-grid">
          {menus
            .filter((m) => m.code !== "home")
            .slice(0, 6)
            .map((m) => (
              <Link
                key={m.id}
                href={m.path}
                prefetch={false}
                className="quick-link"
              >
                <span className="quick-icon">
                  <Icon name={m.icon} />
                </span>
                <strong>{m.title}</strong>
                <span>Abrir módulo</span>
              </Link>
            ))}
          {menus.length <= 1 && (
            <Empty
              title="No hay módulos asignados"
              description="Solicita al administrador que revise los accesos de tu rol."
            />
          )}
        </div>
      </section>
      {readsOrders && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Actividad reciente</h2>
              <p>Los últimos pedidos registrados.</p>
            </div>
          </div>
          {orders.loading ? (
            <Loading />
          ) : orders.error ? (
            <Notice message={orders.error} />
          ) : orders.data?.data.length ? (
            <Table heads={["Pedido", "Fecha", "Modalidad", "Total", "Estado"]}>
              {orders.data.data.map((o) => (
                <tr key={o.id}>
                  <td>
                    <strong>{o.order_number}</strong>
                  </td>
                  <td>{day(o.created_at)}</td>
                  <td>{o.payment_method === "CASH" ? "Contado" : "Crédito"}</td>
                  <td>{money(o.total)}</td>
                  <td>
                    <Badge status={o.status} />
                  </td>
                </tr>
              ))}
            </Table>
          ) : (
            <Empty
              title="Tu próxima oportunidad empieza aquí"
              description="Los pedidos registrados aparecerán en este espacio."
            />
          )}
        </section>
      )}
      {readsDistributors && !readsOrders && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Últimos distribuidores</h2>
              <p>Tu red comercial, en un solo lugar.</p>
            </div>
          </div>
          {distributors.loading ? (
            <Loading />
          ) : distributors.error ? (
            <Notice message={distributors.error} />
          ) : distributors.data?.data.length ? (
            <Table heads={["Razón social", "RUC", "Zona", "Estado"]}>
              {distributors.data.data.map((d) => (
                <tr key={d.id}>
                  <td>
                    <strong>{d.business_name}</strong>
                  </td>
                  <td>{d.ruc}</td>
                  <td>{d.zones?.name}</td>
                  <td>
                    <Badge status={d.status} />
                  </td>
                </tr>
              ))}
            </Table>
          ) : (
            <Empty />
          )}
        </section>
      )}
    </>
  );
}
function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value?: number;
  icon: string;
}) {
  return (
    <div className="stat-card">
      <span className="stat-icon">
        <Icon name={icon} />
      </span>
      <span>{label}</span>
      <strong>{value ?? "—"}</strong>
    </div>
  );
}
