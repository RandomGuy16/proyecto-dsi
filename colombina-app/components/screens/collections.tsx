"use client";
import { useState } from "react";
import { api, useApi } from "@/lib/api";
import { can, day, money, type Profile } from "@/lib/types";
import {
  Empty,
  Field,
  Form,
  Heading,
  Loading,
  Modal,
  Notice,
  Table,
  value,
} from "../ui";

interface Invoice {
  id: string;
  invoice_number: string;
  amount: number;
  due_date: string;
  paid_amount: number;
  credited_amount: number;
  balance_due: number;
  is_overdue: boolean;
  order: { order_number: string };
  distributor: { id: string; business_name: string; ruc: string };
}
interface Report {
  invoice_count: number;
  outstanding_amount: number;
  overdue_count: number;
  overdue_amount: number;
  paid_amount: number;
  credited_amount: number;
}
interface Notification {
  id: string;
  business_name: string;
  message: string;
  status: string;
  created_at: string;
}
type Action =
  | { kind: "payment"; invoice: Invoice; key: string }
  | { kind: "credit-note"; invoice: Invoice }
  | { kind: "notification"; invoice: Invoice };

export function Collections({ profile }: { profile: Profile }) {
  const [action, setAction] = useState<Action | null>(null);
  const [message, setMessage] = useState("");
  const invoices = useApi<Invoice[]>("collections");
  const report = useApi<Report>("collections/report");
  const notifications = useApi<Notification[]>("collections/notifications");
  const refresh = () => {
    invoices.reload();
    report.reload();
    notifications.reload();
  };

  async function submit(data: FormData) {
    if (!action) return;
    if (action.kind === "payment") {
      await api(`collections/invoices/${action.invoice.id}/payments`, {
        method: "POST",
        body: {
          amount: Number(value(data, "amount")),
          idempotency_key: action.key,
        },
      });
    } else if (action.kind === "credit-note") {
      await api(`collections/invoices/${action.invoice.id}/credit-notes`, {
        method: "POST",
        body: {
          amount: Number(value(data, "amount")),
          reason: value(data, "reason"),
        },
      });
    } else {
      await api("collections/notifications", {
        method: "POST",
        body: {
          distributor_id: action.invoice.distributor.id,
          invoice_id: action.invoice.id,
          message: value(data, "message"),
        },
      });
    }
    setAction(null);
    setMessage(
      action.kind === "payment"
        ? "Pago virtual aprobado automáticamente."
        : action.kind === "credit-note"
          ? "Nota de crédito simulada emitida."
          : "Notificación interna simulada registrada.",
    );
    refresh();
  }

  const actionTitle =
    action?.kind === "payment"
      ? "Registrar pago virtual"
      : action?.kind === "credit-note"
        ? "Emitir nota de crédito simulada"
        : "Registrar recordatorio";

  return (
    <>
      <Heading
        eyebrow="CONTABILIDAD"
        title="Cobranzas"
        description="Consulta saldos, registra pagos virtuales y gestiona notificaciones internas."
      />
      <Notice message={message} kind="success" />
      <Notice message={report.error} />
      <div className="stat-grid">
        <Stat
          label="Saldo por cobrar"
          value={
            report.data ? money(report.data.data.outstanding_amount) : "—"
          }
        />
        <Stat label="Facturas vencidas" value={report.data?.data.overdue_count} />
        <Stat
          label="Importe vencido"
          value={report.data ? money(report.data.data.overdue_amount) : "—"}
        />
        <Stat
          label="Pagos registrados"
          value={report.data ? money(report.data.data.paid_amount) : "—"}
        />
      </div>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Saldos pendientes</h2>
            <p>Los pagos ilimitados se aprueban automáticamente como dinero virtual.</p>
          </div>
        </div>
        <Notice message={invoices.error} />
        {invoices.loading ? (
          <Loading />
        ) : invoices.data?.data.length ? (
          <Table
            heads={[
              "Distribuidor",
              "Factura / pedido",
              "Vencimiento",
              "Total",
              "Pagado",
              "Nota de crédito",
              "Saldo",
              "Acciones",
            ]}
          >
            {invoices.data.data.map((invoice) => (
              <tr key={invoice.id}>
                <td>
                  <strong>{invoice.distributor.business_name}</strong>
                  <small>RUC {invoice.distributor.ruc}</small>
                </td>
                <td>
                  <strong>{invoice.invoice_number}</strong>
                  <small>{invoice.order.order_number}</small>
                </td>
                <td>
                  {day(invoice.due_date)}
                  {invoice.is_overdue && <small>Vencida</small>}
                </td>
                <td>{money(invoice.amount)}</td>
                <td>{money(invoice.paid_amount)}</td>
                <td>{money(invoice.credited_amount)}</td>
                <td>
                  <strong>{money(invoice.balance_due)}</strong>
                </td>
                <td>
                  <div className="table-actions">
                    {can(profile, "payments:register") && (
                      <button
                        className="text-button"
                        onClick={() =>
                          setAction({
                            kind: "payment",
                            invoice,
                            key: crypto.randomUUID(),
                          })
                        }
                      >
                        Registrar pago
                      </button>
                    )}
                    {can(profile, "credit-notes:issue") && (
                      <button
                        className="text-button"
                        onClick={() =>
                          setAction({ kind: "credit-note", invoice })
                        }
                      >
                        Nota de crédito
                      </button>
                    )}
                    {can(profile, "collections:notify") && (
                      <button
                        className="text-button"
                        onClick={() =>
                          setAction({ kind: "notification", invoice })
                        }
                      >
                        Recordatorio
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          !invoices.error && (
            <Empty
              title="No hay saldos pendientes"
              description="Las facturas por cobrar aparecerán en este listado."
            />
          )
        )}
      </section>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Notificaciones internas simuladas</h2>
            <p>No se envían correos ni mensajes externos.</p>
          </div>
        </div>
        <Notice message={notifications.error} />
        {notifications.loading ? (
          <Loading />
        ) : notifications.data?.data.length ? (
          <Table heads={["Distribuidor", "Mensaje", "Estado", "Fecha"]}>
            {notifications.data.data.map((notification) => (
              <tr key={notification.id}>
                <td>{notification.business_name}</td>
                <td>{notification.message}</td>
                <td>{notification.status}</td>
                <td>{day(notification.created_at)}</td>
              </tr>
            ))}
          </Table>
        ) : (
          !notifications.error && (
            <Empty
              title="Sin notificaciones"
              description="Los recordatorios simulados se mostrarán aquí."
            />
          )
        )}
      </section>
      {action && (
        <Modal
          title={`${actionTitle} · ${action.invoice.invoice_number}`}
          onClose={() => setAction(null)}
        >
          <Form
            label={
              action.kind === "payment"
                ? "Aprobar pago virtual"
                : action.kind === "credit-note"
                  ? "Emitir nota simulada"
                  : "Registrar recordatorio"
            }
            onCancel={() => setAction(null)}
            onSubmit={() => setAction(null)}
            submit={submit}
          >
            {action.kind !== "notification" ? (
              <Field label="Importe">
                <input
                  name="amount"
                  type="number"
                  min="0.01"
                  max={action.invoice.balance_due}
                  step="0.01"
                  defaultValue={action.invoice.balance_due}
                  required
                />
              </Field>
            ) : (
              <Field label="Mensaje">
                <textarea name="message" maxLength={1000} required />
              </Field>
            )}
            {action.kind === "credit-note" && (
              <Field label="Motivo">
                <textarea name="reason" maxLength={1000} required />
              </Field>
            )}
          </Form>
        </Modal>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value?: number | string }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value ?? "—"}</strong>
    </div>
  );
}
