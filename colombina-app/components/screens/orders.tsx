"use client";
import { useState } from "react";
import { api, useApi } from "@/lib/api";
import {
  can,
  day,
  money,
  statusLabels,
  today,
  type Order,
  type Profile,
} from "@/lib/types";
import {
  Badge,
  Empty,
  Field,
  Form,
  Heading,
  Loading,
  Modal,
  Notice,
  Pagination,
  Table,
  value,
} from "../ui";
const titles: Record<string, [string, string]> = {
  "my-orders": [
    "Mis pedidos",
    "Consulta el estado y los detalles de tus compras.",
  ],
  orders: [
    "Pedidos comerciales",
    "Consulta los pedidos registrados y su avance comercial.",
  ],
  credit: [
    "Evaluación de crédito",
    "Revisa las solicitudes pendientes y toma una decisión.",
  ],
  formalize: [
    "Pedidos confirmados",
    "Formaliza los pedidos aprobados y confirma su entrega.",
  ],
};
export function Orders({ mode, profile }: { mode: string; profile: Profile }) {
  const [page, setPage] = useState(1),
    [status, setStatus] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [selected, setSelected] = useState<string | null>(null),
    [message, setMessage] = useState("");
  const endpoint =
    mode === "credit"
      ? `credit/pending?page=${page}`
      : `orders?page=${page}${mode === "formalize" ? "&status=CONFIRMED" : status ? "&status=" + status : ""}${from ? "&from=" + from : ""}${to ? "&to=" + to : ""}`;
  const result = useApi<Order[]>(endpoint);
  const [title, description] = titles[mode];
  return (
    <>
      <Heading
        eyebrow="GESTIÓN COMERCIAL"
        title={title}
        description={description}
      />
      <Notice message={message} kind="success" />
      <section className="panel">
        {mode !== "credit" && (
          <div className="toolbar">
            {mode !== "formalize" && (
              <select
                aria-label="Estado de pedido"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Todos los estados</option>
                {Object.keys(statusLabels)
                  .filter(
                    (s) =>
                      ![
                        "ACTIVE",
                        "INACTIVE",
                        "EXPIRED",
                        "CANCELLED",
                        "DRAFT",
                      ].includes(s),
                  )
                  .map((s) => (
                    <option key={s} value={s}>
                      {statusLabels[s]}
                    </option>
                  ))}
              </select>
            )}
            <Field label="Desde">
              <input
                type="date"
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPage(1);
                }}
              />
            </Field>
            <Field label="Hasta">
              <input
                type="date"
                min={from}
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  setPage(1);
                }}
              />
            </Field>
          </div>
        )}
        <Notice message={result.error} />
        {result.loading ? (
          <Loading />
        ) : result.data?.data.length ? (
          <>
            <Table
              heads={[
                "Pedido",
                "Fecha de registro",
                "Entrega solicitada",
                "Modalidad",
                "Total",
                "Estado",
                "Acciones",
              ]}
            >
              {result.data.data.map((o) => (
                <tr key={o.id}>
                  <td>
                    <strong>{o.order_number}</strong>
                    {o.distributors && (
                      <small>{o.distributors.business_name}</small>
                    )}
                  </td>
                  <td>{day(o.created_at)}</td>
                  <td>{day(o.requested_delivery_date)}</td>
                  <td>{o.payment_method === "CASH" ? "Contado" : "Crédito"}</td>
                  <td>{money(o.total)}</td>
                  <td>
                    <Badge status={o.status} />
                  </td>
                  <td>
                    <button
                      className="text-button"
                      onClick={() => setSelected(o.id)}
                    >
                      {mode === "credit"
                        ? "Evaluar"
                        : mode === "formalize"
                          ? "Formalizar"
                          : "Ver detalle"}
                    </button>
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination
              page={page}
              onChange={setPage}
              total={result.data.meta?.total ?? 0}
            />
          </>
        ) : (
          !result.error && (
            <Empty
              title={
                mode === "credit"
                  ? "No hay créditos por evaluar"
                  : mode === "formalize"
                    ? "No hay pedidos pendientes de formalizar"
                    : "No se encontraron pedidos"
              }
              description="Cuando haya actividad disponible la encontrarás aquí."
            />
          )
        )}
      </section>
      {selected && (
        <OrderDetail
          id={selected}
          profile={profile}
          mode={mode}
          close={() => setSelected(null)}
          changed={() => {
            setSelected(null);
            setMessage("Pedido actualizado correctamente.");
            result.reload();
          }}
        />
      )}
    </>
  );
}
function OrderDetail({
  id,
  profile,
  mode,
  close,
  changed,
}: {
  id: string;
  profile: Profile;
  mode: string;
  close: () => void;
  changed: () => void;
}) {
  const result = useApi<Order>("orders/" + id);
  const credit = useApi<{
    current_debt: number;
    overdue_debt: number;
    available_credit: number;
    committed_credit: number;
  }>(mode === "credit" ? "credit/" + id : null);
  const order = result.data?.data;
  const [action, setAction] = useState("");
  return (
    <Modal title="Detalle del pedido" onClose={close} wide>
      <Notice message={result.error} />
      {result.loading ? (
        <Loading />
      ) : (
        order && (
          <>
            <div className="detail-title">
              <div>
                <h2>{order.order_number}</h2>
                <p>Registrado el {day(order.created_at)}</p>
              </div>
              <Badge status={order.status} />
            </div>
            <div className="detail-grid">
              <div>
                <small>Modalidad de pago</small>
                <strong>
                  {order.payment_method === "CASH" ? "Contado" : "Crédito"}
                </strong>
              </div>
              <div>
                <small>Entrega solicitada</small>
                <strong>{day(order.requested_delivery_date)}</strong>
              </div>
              <div>
                <small>Entrega confirmada</small>
                <strong>{day(order.confirmed_delivery_date)}</strong>
              </div>
              <div>
                <small>Total del pedido</small>
                <strong>{money(order.total)}</strong>
              </div>
            </div>
            <Table
              heads={[
                "Producto",
                "Cantidad",
                "Precio unitario",
                "Descuento",
                "Total",
              ]}
            >
              {order.order_items?.map((i) => (
                <tr key={i.id}>
                  <td>
                    <strong>{i.product_name_snapshot}</strong>
                    <small>{i.sku_snapshot}</small>
                  </td>
                  <td>{i.quantity}</td>
                  <td>{money(i.unit_price)}</td>
                  <td>{i.discount_percentage}%</td>
                  <td>{money(i.total)}</td>
                </tr>
              ))}
            </Table>
            <div className="order-totals">
              <span>Subtotal: {money(order.subtotal)}</span>
              <span>Descuento: {money(order.discount_total)}</span>
              <strong>Total: {money(order.total)}</strong>
            </div>
            {order.rejection_reason && (
              <Notice
                message={"Motivo de rechazo: " + order.rejection_reason}
              />
            )}
            <Notice message={credit.error} />
            {mode === "credit" && credit.loading && <Loading />}
            {mode === "credit" && credit.data && (
              <div className="credit-summary">
                <h3>Situación crediticia</h3>
                <div className="detail-grid">
                  <div>
                    <small>Deuda actual</small>
                    <strong>{money(credit.data.data.current_debt)}</strong>
                  </div>
                  <div>
                    <small>Deuda vencida</small>
                    <strong>{money(credit.data.data.overdue_debt)}</strong>
                  </div>
                  <div>
                    <small>Crédito comprometido</small>
                    <strong>{money(credit.data.data.committed_credit)}</strong>
                  </div>
                  <div>
                    <small>Crédito disponible</small>
                    <strong>{money(credit.data.data.available_credit)}</strong>
                  </div>
                </div>
              </div>
            )}
            {order.status === "PENDING_CREDIT" &&
              can(profile, "credit:read") &&
              mode === "credit" && (
                <>
                  <div className="form-actions">
                    {can(profile, "credit:reject") && (
                      <button
                        className="button danger"
                        onClick={() => setAction("reject")}
                      >
                        Rechazar crédito
                      </button>
                    )}
                    {can(profile, "credit:approve") && (
                      <button
                        className="button"
                        onClick={() => setAction("approve")}
                      >
                        Aprobar crédito
                      </button>
                    )}
                  </div>
                  {action && (
                    <Form
                      key={action}
                      label={
                        action === "approve"
                          ? "Confirmar aprobación"
                          : "Confirmar rechazo"
                      }
                      onCancel={() => setAction("")}
                      submit={async (data) => {
                        await api(
                          "orders/" +
                            id +
                            (action === "approve"
                              ? "/approve-credit"
                              : "/reject-credit"),
                          {
                            method: "POST",
                            body:
                              action === "approve"
                                ? {}
                                : { reason: value(data, "reason") },
                          },
                        );
                        changed();
                      }}
                    >
                      {action === "reject" ? (
                        <Field label="Motivo del rechazo">
                          <textarea
                            name="reason"
                            minLength={1}
                            maxLength={1000}
                            required
                          />
                        </Field>
                      ) : (
                        <p>
                          El pedido quedará confirmado y comprometerá su importe
                          en el crédito disponible.
                        </p>
                      )}
                    </Form>
                  )}
                </>
              )}
            {order.status === "CONFIRMED" &&
              can(profile, "orders:formalize") && (
                <Form
                  label="Formalizar pedido"
                  submit={async (data) => {
                    await api("orders/" + id + "/formalize", {
                      method: "POST",
                      body: { confirmed_delivery_date: value(data, "date") },
                    });
                    changed();
                  }}
                >
                  <Field label="Fecha de entrega definitiva">
                    <input
                      name="date"
                      type="date"
                      min={today()}
                      defaultValue={
                        order.requested_delivery_date >= today()
                          ? order.requested_delivery_date
                          : today()
                      }
                      required
                    />
                  </Field>
                </Form>
              )}
          </>
        )
      )}
    </Modal>
  );
}
