"use client";
import { useState, type FormEvent } from "react";
import { api, useApi } from "@/lib/api";
import {
  can,
  day,
  money,
  today,
  type Agreement,
  type Catalog,
  type Distributor,
  type Profile,
  type Zone,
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
  number,
  value,
} from "../ui";
import { Icon } from "../icons";
type Options = {
  zones: Zone[];
  catalogs: Catalog[];
  profiles: { id: string; full_name: string; email: string }[];
};
export function Distributors({ profile }: { profile: Profile }) {
  const [page, setPage] = useState(1),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [status, setStatus] = useState(""),
    [selected, setSelected] = useState<string | null>(null),
    [editing, setEditing] = useState<Distributor | "new" | null>(null),
    [message, setMessage] = useState("");
  const list = useApi<Distributor[]>(
    `distributors?page=${page}&business_name=${encodeURIComponent(filter)}${status ? "&status=" + status : ""}`,
  );
  const options = useApi<Options>("distributors/options");
  function search(e: FormEvent) {
    e.preventDefault();
    setFilter(query);
    setPage(1);
  }
  return (
    <>
      <Heading
        eyebrow="RELACIONES COMERCIALES"
        title="Distribuidores"
        description="Gestiona tu red de distribuidores y sus condiciones comerciales."
        action={
          can(profile, "distributors:create") && (
            <button className="button" onClick={() => setEditing("new")}>
              <Icon name="plus" />
              Registrar distribuidor
            </button>
          )
        }
      />
      <Notice message={message} kind="success" />
      <section className="panel">
        <form className="toolbar" onSubmit={search}>
          <div className="search-box">
            <Icon name="search" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por razón social"
              aria-label="Buscar por razón social"
            />
            <button className="text-button">Buscar</button>
          </div>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filtrar por estado"
          >
            <option value="">Todos los estados</option>
            <option value="ACTIVE">Activos</option>
            <option value="INACTIVE">Inactivos</option>
          </select>
        </form>
        <Notice message={list.error} />
        {list.loading ? (
          <Loading />
        ) : list.data?.data.length ? (
          <>
            <Table
              heads={[
                "Distribuidor",
                "RUC",
                "Zona",
                "Contacto",
                "Estado",
                "Acciones",
              ]}
            >
              {list.data.data.map((d) => (
                <tr key={d.id}>
                  <td>
                    <strong>{d.business_name}</strong>
                    <small>{d.address}</small>
                  </td>
                  <td>{d.ruc}</td>
                  <td>{d.zones?.name ?? "—"}</td>
                  <td>
                    {d.contact_name}
                    <small>{d.phone}</small>
                  </td>
                  <td>
                    <Badge status={d.status} />
                  </td>
                  <td>
                    <button
                      className="text-button"
                      onClick={() => setSelected(d.id)}
                    >
                      Ver detalle
                    </button>
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination
              page={page}
              onChange={setPage}
              total={list.data.meta?.total ?? 0}
            />
          </>
        ) : (
          !list.error && (
            <Empty
              title="No se encontraron distribuidores"
              description="Prueba otra búsqueda o registra tu primer distribuidor."
            />
          )
        )}
      </section>
      {selected && (
        <DistributorDetail
          id={selected}
          profile={profile}
          close={() => setSelected(null)}
          edit={(d) => {
            setSelected(null);
            setEditing(d);
          }}
          changed={() => {
            setSelected(null);
            list.reload();
            options.reload();
            setMessage("Distribuidor actualizado correctamente.");
          }}
        />
      )}
      {editing && (
        <Modal
          title={
            editing === "new" ? "Registrar distribuidor" : "Editar distribuidor"
          }
          onClose={() => setEditing(null)}
          wide
        >
          {options.loading ? (
            <Loading />
          ) : options.error ? (
            <Notice message={options.error} />
          ) : (
            options.data && (
              <DistributorForm
                existing={editing === "new" ? null : editing}
                options={options.data.data}
                close={() => setEditing(null)}
                saved={() => {
                  setEditing(null);
                  list.reload();
                  options.reload();
                  setMessage("Datos comerciales guardados correctamente.");
                }}
              />
            )
          )}
        </Modal>
      )}
    </>
  );
}
function DistributorForm({
  existing,
  options,
  close,
  saved,
}: {
  existing: Distributor | null;
  options: Options;
  close: () => void;
  saved: () => void;
}) {
  const current = existing?.commercial_agreements?.find(
    (a) => a.status === "ACTIVE",
  );
  const [changeAgreement, setChangeAgreement] = useState(!existing);
  return (
    <Form
      onCancel={close}
      label={existing ? "Guardar cambios" : "Registrar distribuidor"}
      submit={async (data) => {
        const body: Record<string, unknown> = {
          business_name: value(data, "business_name"),
          address: value(data, "address"),
          contact_name: value(data, "contact_name"),
          phone: value(data, "phone"),
          zone_id: value(data, "zone_id"),
        };
        if (!existing) {
          body.profile_id = value(data, "profile_id");
          body.ruc = value(data, "ruc");
        }
        if (changeAgreement)
          body.agreement = {
            payment_method: value(data, "payment_method"),
            discount_percentage: number(data, "discount_percentage"),
            credit_limit: number(data, "credit_limit"),
            valid_from: value(data, "valid_from"),
            valid_until: value(data, "valid_until") || null,
            catalog_ids: data.getAll("catalog_ids"),
          };
        await api(existing ? "distributors/" + existing.id : "distributors", {
          method: existing ? "PATCH" : "POST",
          body,
        });
        saved();
      }}
    >
      <div className="form-grid">
        {!existing && (
          <>
            <Field
              label="Cuenta del distribuidor"
              hint="El administrador debe crear primero su usuario."
            >
              <select name="profile_id" required defaultValue="">
                <option value="" disabled>
                  Selecciona una cuenta disponible
                </option>
                {options.profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} · {p.email}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="RUC">
              <input
                name="ruc"
                inputMode="numeric"
                pattern="[0-9]{11}"
                minLength={11}
                maxLength={11}
                placeholder="11 dígitos"
                required
              />
            </Field>
          </>
        )}
        <Field label="Razón social">
          <input
            name="business_name"
            defaultValue={existing?.business_name}
            required
            maxLength={250}
          />
        </Field>
        <Field label="Zona asignada">
          <select
            name="zone_id"
            defaultValue={existing?.zone_id ?? ""}
            required
          >
            <option value="" disabled>
              Selecciona una zona
            </option>
            {options.zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Dirección">
          <input
            name="address"
            defaultValue={existing?.address}
            required
            maxLength={250}
          />
        </Field>
        <Field label="Contacto de compras">
          <input
            name="contact_name"
            defaultValue={existing?.contact_name}
            required
            maxLength={250}
          />
        </Field>
        <Field label="Teléfono">
          <input
            name="phone"
            type="tel"
            defaultValue={existing?.phone}
            minLength={6}
            maxLength={30}
            required
          />
        </Field>
      </div>
      {existing && (
        <label className="check-row">
          <input
            type="checkbox"
            checked={changeAgreement}
            onChange={(e) => setChangeAgreement(e.target.checked)}
          />
          Crear una nueva versión del acuerdo comercial
        </label>
      )}
      {changeAgreement && (
        <>
          <div className="section-label">
            <h3>Acuerdo comercial</h3>
            <p>Sus condiciones se aplicarán a los nuevos pedidos.</p>
          </div>
          <div className="form-grid">
            <Field label="Modalidad habilitada">
              <select
                name="payment_method"
                defaultValue={current?.payment_method ?? "CASH"}
              >
                <option value="CASH">Contado</option>
                <option value="CREDIT">Contado y crédito</option>
              </select>
            </Field>
            <Field label="Descuento (%)">
              <input
                name="discount_percentage"
                type="number"
                step="0.01"
                min="0"
                max="100"
                defaultValue={current?.discount_percentage ?? 0}
                required
              />
            </Field>
            <Field label="Línea de crédito (S/)">
              <input
                name="credit_limit"
                type="number"
                step="0.01"
                min="0"
                defaultValue={current?.credit_limit ?? 0}
                required
              />
            </Field>
            <Field label="Vigente desde">
              <input
                name="valid_from"
                type="date"
                defaultValue={today()}
                required
              />
            </Field>
            <Field label="Vigente hasta (opcional)">
              <input name="valid_until" type="date" />
            </Field>
          </div>
          <h3>Catálogos habilitados</h3>
          <div className="check-grid">
            {options.catalogs.map((c) => (
              <label className="check-row" key={c.id}>
                <input
                  type="checkbox"
                  name="catalog_ids"
                  value={c.id}
                  defaultChecked={
                    current
                      ? current.agreement_catalogs.some(
                          (a) => a.catalog_id === c.id,
                        )
                      : options.catalogs.length === 1
                  }
                />
                {c.name}
              </label>
            ))}
          </div>
        </>
      )}
    </Form>
  );
}
function DistributorDetail({
  id,
  profile,
  close,
  edit,
  changed,
}: {
  id: string;
  profile: Profile;
  close: () => void;
  edit: (d: Distributor) => void;
  changed: () => void;
}) {
  const result = useApi<Distributor>("distributors/" + id);
  const [confirm, setConfirm] = useState(false);
  const d = result.data?.data;
  return (
    <Modal title="Detalle del distribuidor" onClose={close} wide>
      <Notice message={result.error} />
      {result.loading ? (
        <Loading />
      ) : (
        d && (
          <>
            <div className="detail-title">
              <div>
                <h2>{d.business_name}</h2>
                <p>RUC {d.ruc}</p>
              </div>
              <Badge status={d.status} />
            </div>
            <div className="detail-grid">
              <Detail label="Zona" value={d.zones?.name ?? "—"} />
              <Detail label="Dirección" value={d.address} />
              <Detail label="Contacto" value={d.contact_name} />
              <Detail label="Teléfono" value={d.phone} />
              <Detail label="Deuda actual" value={money(d.current_debt)} />
              <Detail label="Deuda vencida" value={money(d.overdue_debt)} />
            </div>
            <h3>Historial de acuerdos comerciales</h3>
            {d.commercial_agreements?.length ? (
              <Table
                heads={[
                  "Vigencia",
                  "Modalidad",
                  "Descuento",
                  "Línea de crédito",
                  "Estado",
                ]}
              >
                {d.commercial_agreements.map((a: Agreement) => (
                  <tr key={a.id}>
                    <td>
                      {day(a.valid_from)}
                      <small>
                        {a.valid_until
                          ? "Hasta " + day(a.valid_until)
                          : "Sin fecha de fin"}
                      </small>
                    </td>
                    <td>
                      {a.payment_method === "CREDIT" ? "Crédito" : "Contado"}
                    </td>
                    <td>{a.discount_percentage}%</td>
                    <td>{money(a.credit_limit)}</td>
                    <td>
                      <Badge status={a.status} />
                    </td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Empty title="Sin acuerdos registrados" />
            )}
            {d.status === "ACTIVE" && (
              <div className="form-actions">
                {can(profile, "distributors:update") && (
                  <button className="button secondary" onClick={() => edit(d)}>
                    Modificar datos y acuerdo
                  </button>
                )}
                {can(profile, "distributors:deactivate") && (
                  <button
                    className="button danger"
                    onClick={() => setConfirm(!confirm)}
                  >
                    Dar de baja
                  </button>
                )}
              </div>
            )}
            {confirm && (
              <Form
                label="Confirmar baja"
                onCancel={() => setConfirm(false)}
                submit={async () => {
                  await api("distributors/" + d.id + "/deactivate", {
                    method: "POST",
                  });
                  changed();
                }}
              >
                <Notice message="El distribuidor perderá su acceso. La baja solo se permite si no tiene pedidos en curso ni deudas." />
              </Form>
            )}
            {can(profile, "*") && d.status === "ACTIVE" && (
              <details className="finance">
                <summary>Configurar deuda simulada</summary>
                <Form
                  label="Actualizar deuda"
                  submit={async (data) => {
                    await api("admin/distributors/" + d.id + "/finances", {
                      method: "PATCH",
                      body: {
                        current_debt: number(data, "current_debt"),
                        overdue_debt: number(data, "overdue_debt"),
                      },
                    });
                    result.reload();
                  }}
                >
                  <div className="form-grid">
                    <Field label="Deuda actual (S/)">
                      <input
                        type="number"
                        name="current_debt"
                        min="0"
                        step="0.01"
                        defaultValue={d.current_debt}
                        required
                      />
                    </Field>
                    <Field label="Deuda vencida (S/)">
                      <input
                        type="number"
                        name="overdue_debt"
                        min="0"
                        step="0.01"
                        defaultValue={d.overdue_debt}
                        required
                      />
                    </Field>
                  </div>
                </Form>
              </details>
            )}
          </>
        )
      )}
    </Modal>
  );
}
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}
