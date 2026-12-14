"use client";
import { useApi } from "@/lib/api";
import { day, money } from "@/lib/types";
import { Badge, Empty, Heading, Loading, Notice, Table } from "../ui";

interface Invoice {
  id: string;
  invoice_number: string;
  amount: number;
  due_date: string;
  status: string;
  validation_code: string;
  validation_status: string;
  is_simulated: boolean;
  paid_amount: number;
  credited_amount: number;
  balance_due: number;
  is_overdue: boolean;
  order: { order_number: string; payment_method: string };
}

export function Account() {
  const invoices = useApi<Invoice[]>("billing/invoices");
  const balance =
    invoices.data?.data.reduce(
      (total, invoice) => total + Number(invoice.balance_due),
      0,
    ) ?? 0;
  return (
    <>
      <Heading
        eyebrow="MI CUENTA"
        title="Estado de cuenta"
        description="Consulta facturas, pagos y notas de crédito registradas."
      />
      <div className="stat-grid">
        <div className="stat-card">
          <span>Saldo pendiente</span>
          <strong>{money(balance)}</strong>
        </div>
        <div className="stat-card">
          <span>Facturas</span>
          <strong>{invoices.data?.data.length ?? "—"}</strong>
        </div>
      </div>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Facturas y movimientos</h2>
            <p>
              Los códigos tributarios están simulados y no acreditan una
              declaración ante SUNAT.
            </p>
          </div>
        </div>
        <Notice message={invoices.error} />
        {invoices.loading ? (
          <Loading />
        ) : invoices.data?.data.length ? (
          <Table
            heads={[
              "Factura",
              "Pedido",
              "Emisión / vencimiento",
              "Importe",
              "Pagado",
              "Notas de crédito",
              "Saldo",
              "Estado",
            ]}
          >
            {invoices.data.data.map((invoice) => (
              <tr key={invoice.id}>
                <td>
                  <strong>{invoice.invoice_number}</strong>
                  <small>{invoice.validation_code}</small>
                </td>
                <td>{invoice.order.order_number}</td>
                <td>
                  Vence {day(invoice.due_date)}
                  {invoice.is_overdue && <small>Vencida</small>}
                </td>
                <td>{money(invoice.amount)}</td>
                <td>{money(invoice.paid_amount)}</td>
                <td>{money(invoice.credited_amount)}</td>
                <td>
                  <strong>{money(invoice.balance_due)}</strong>
                </td>
                <td>
                  <Badge status={invoice.status} />
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          !invoices.error && (
            <Empty
              title="No hay facturas"
              description="Las facturas emitidas aparecerán en tu estado de cuenta."
            />
          )
        )}
      </section>
    </>
  );
}
