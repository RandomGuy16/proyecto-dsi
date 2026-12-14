"use client";
import { useState } from "react";
import { api, useApi } from "@/lib/api";
import { can, day, money, today, type Profile } from "@/lib/types";
import {
  Badge,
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

interface DispatchCandidate {
  id: string;
  order_number: string;
  total: number;
  payment_method: string;
  confirmed_delivery_date: string | null;
  distributor: { id: string; business_name: string; ruc: string };
}
interface DispatchRecord {
  id: string;
  dispatch_number: string;
  carrier_name: string;
  scheduled_date: string;
  status: string;
  delivered_at: string | null;
  order: {
    order_number: string;
    total: number;
    payment_method: string;
    status: string;
  };
  distributor: { business_name: string; ruc: string };
  guide: { guide_number: string; validation_status: string } | null;
  invoice: { invoice_number: string; validation_status: string } | null;
}

export function Dispatch({ profile }: { profile: Profile }) {
  const internal = can(profile, "dispatch:read");
  const canCreate = can(profile, "dispatch:create");
  const [selected, setSelected] = useState<DispatchCandidate | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const candidates = useApi<DispatchCandidate[]>(
    canCreate ? "dispatch/orders" : null,
  );
  const dispatches = useApi<DispatchRecord[]>("dispatch");

  async function update(path: string, id: string, success: string) {
    setMessage("");
    setError("");
    try {
      await api(`${path}/${id}`, { method: "POST", body: {} });
      setMessage(success);
      dispatches.reload();
      candidates.reload();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "No se pudo actualizar",
      );
    }
  }

  return (
    <>
      <Heading
        eyebrow={internal ? "OPERACIONES" : "MI CUENTA"}
        title={internal ? "Despacho" : "Seguimiento de pedidos"}
        description={
          internal
            ? "Programa despachos y registra documentos y entregas."
            : "Consulta el avance de tus pedidos y documentos asociados."
        }
      />
      <Notice message={message} kind="success" />
      <Notice message={error} />
      {canCreate && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Pedidos por despachar</h2>
              <p>Pedidos formalizados que aún no tienen despacho asignado.</p>
            </div>
          </div>
          <Notice message={candidates.error} />
          {candidates.loading ? (
            <Loading />
          ) : candidates.data?.data.length ? (
            <Table
              heads={[
                "Pedido",
                "Distribuidor",
                "Entrega confirmada",
                "Total",
                "Acción",
              ]}
            >
              {candidates.data.data.map((order) => (
                <tr key={order.id}>
                  <td>
                    <strong>{order.order_number}</strong>
                  </td>
                  <td>
                    {order.distributor.business_name}
                    <small>RUC {order.distributor.ruc}</small>
                  </td>
                  <td>{day(order.confirmed_delivery_date)}</td>
                  <td>{money(order.total)}</td>
                  <td>
                    <button
                      className="text-button"
                      onClick={() => setSelected(order)}
                    >
                      Programar despacho
                    </button>
                  </td>
                </tr>
              ))}
            </Table>
          ) : (
            !candidates.error && (
              <Empty
                title="No hay pedidos por despachar"
                description="Los pedidos formalizados aparecerán aquí."
              />
            )
          )}
        </section>
      )}
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{internal ? "Despachos registrados" : "Mis despachos"}</h2>
            <p>
              Los documentos tributarios mostrados fueron aceptados por un
              simulador local y no tienen validez tributaria.
            </p>
          </div>
        </div>
        <Notice message={dispatches.error} />
        {dispatches.loading ? (
          <Loading />
        ) : dispatches.data?.data.length ? (
          <Table
            heads={[
              "Despacho",
              "Pedido y distribuidor",
              "Fecha programada",
              "Estado",
              "Guía simulada",
              "Factura simulada",
              ...(internal ? ["Acciones"] : []),
            ]}
          >
            {dispatches.data.data.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.dispatch_number}</strong>
                  <small>{item.carrier_name}</small>
                </td>
                <td>
                  <strong>{item.order.order_number}</strong>
                  <small>{item.distributor.business_name}</small>
                </td>
                <td>{day(item.scheduled_date)}</td>
                <td>
                  <Badge status={item.status} />
                </td>
                <td>
                  {item.guide ? (
                    <>
                      <strong>{item.guide.guide_number}</strong>
                      <small>Validación simulada</small>
                    </>
                  ) : (
                    "Pendiente"
                  )}
                </td>
                <td>
                  {item.invoice ? (
                    <>
                      <strong>{item.invoice.invoice_number}</strong>
                      <small>Validación simulada</small>
                    </>
                  ) : (
                    "Pendiente"
                  )}
                </td>
                {internal && (
                  <td>
                    <div className="table-actions">
                      {can(profile, "tax-documents:issue") && !item.guide && (
                        <button
                          className="text-button"
                          onClick={() =>
                            update(
                              "dispatch",
                              `${item.id}/guide`,
                              "Guía simulada emitida.",
                            )
                          }
                        >
                          Emitir guía
                        </button>
                      )}
                      {can(profile, "billing:issue") &&
                        item.guide &&
                        !item.invoice && (
                          <button
                            className="text-button"
                            onClick={() =>
                              update(
                                "dispatch",
                                `${item.id}/invoice`,
                                "Factura simulada emitida.",
                              )
                            }
                          >
                            Emitir factura
                          </button>
                        )}
                      {can(profile, "dispatch:deliver") &&
                        item.guide &&
                        item.invoice &&
                        item.status !== "DELIVERED" && (
                          <button
                            className="text-button"
                            onClick={() =>
                              update(
                                "dispatch",
                                `${item.id}/deliver`,
                                "Entrega registrada.",
                              )
                            }
                          >
                            Confirmar entrega
                          </button>
                        )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </Table>
        ) : (
          !dispatches.error && (
            <Empty
              title="Aún no hay despachos"
              description="Los despachos y su seguimiento se mostrarán aquí."
            />
          )
        )}
      </section>
      {selected && (
        <Modal
          title={`Programar ${selected.order_number}`}
          onClose={() => setSelected(null)}
        >
          <Form
            label="Crear despacho"
            onCancel={() => setSelected(null)}
            onSubmit={() => setSelected(null)}
            submit={async (data) => {
              await api("dispatch", {
                method: "POST",
                body: {
                  order_id: selected.id,
                  carrier_name: value(data, "carrier_name"),
                  scheduled_date: value(data, "scheduled_date"),
                },
              });
              setMessage("Despacho creado correctamente.");
              setError("");
              dispatches.reload();
              candidates.reload();
            }}
          >
            <Field label="Transportista">
              <input name="carrier_name" required maxLength={150} />
            </Field>
            <Field label="Fecha programada">
              <input
                name="scheduled_date"
                type="date"
                min={today()}
                defaultValue={selected.confirmed_delivery_date ?? today()}
                required
              />
            </Field>
          </Form>
        </Modal>
      )}
    </>
  );
}
