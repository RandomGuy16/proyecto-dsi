"use client";
import { useState } from "react";
import { api, useApi } from "@/lib/api";
import {
  day,
  roleLabels,
  type Catalog,
  type Product,
  type Profile,
  type User,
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
export function Users({ profile }: { profile: Profile }) {
  const [page, setPage] = useState(1),
    [editing, setEditing] = useState<User | "new" | null>(null),
    [message, setMessage] = useState("");
  const result = useApi<User[]>("admin/users?page=" + page);
  return (
    <>
      <Heading
        eyebrow="ADMINISTRACIÓN"
        title="Usuarios"
        description="Administra las cuentas del equipo y de tus distribuidores."
        action={
          <button className="button" onClick={() => setEditing("new")}>
            <Icon name="plus" />
            Crear usuario
          </button>
        }
      />
      <Notice message={message} kind="success" />
      <section className="panel">
        <Notice message={result.error} />
        {result.loading ? (
          <Loading />
        ) : result.data?.data.length ? (
          <>
            <Table heads={["Usuario", "Correo", "Roles", "Estado", "Acciones"]}>
              {result.data.data.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.full_name}</strong>
                    {u.id === profile.id && <small>Tu cuenta</small>}
                  </td>
                  <td>{u.email}</td>
                  <td>
                    {u.profile_roles
                      .map((r) => roleLabels[r.role_code] ?? r.role_code)
                      .join(", ") || "Sin rol asignado"}
                  </td>
                  <td>
                    <Badge status={u.status} />
                  </td>
                  <td>
                    <button
                      className="text-button"
                      onClick={() => setEditing(u)}
                    >
                      Editar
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
          <Empty />
        )}
      </section>
      {editing && (
        <Modal
          title={editing === "new" ? "Crear usuario" : "Editar usuario"}
          onClose={() => setEditing(null)}
        >
          <UserForm
            user={editing === "new" ? null : editing}
            own={editing !== "new" && editing.id === profile.id}
            close={() => setEditing(null)}
            saved={() => {
              setEditing(null);
              setMessage("Usuario guardado correctamente.");
              result.reload();
            }}
          />
        </Modal>
      )}
    </>
  );
}
function UserForm({
  user,
  own,
  close,
  saved,
}: {
  user: User | null;
  own: boolean;
  close: () => void;
  saved: () => void;
}) {
  const [roles, setRoles] = useState(
    user?.profile_roles.map((r) => r.role_code) ?? ["DISTRIBUTOR"],
  );
  const distributor = !!user?.profile_roles.some(
    (r) => r.role_code === "DISTRIBUTOR",
  );
  return (
    <Form
      onCancel={close}
      label={user ? "Guardar cambios" : "Crear cuenta"}
      submit={async (data) => {
        const body: Record<string, unknown> = {
          full_name: value(data, "full_name"),
        };
        if (!user) {
          body.email = value(data, "email");
          body.password = value(data, "password");
          body.roles = roles;
        } else if (!own && !distributor) {
          body.roles = roles;
          body.status = value(data, "status");
        }
        await api(user ? "admin/users/" + user.id : "admin/users", {
          method: user ? "PATCH" : "POST",
          body,
        });
        saved();
      }}
    >
      <Field label="Nombre completo">
        <input
          name="full_name"
          defaultValue={user?.full_name}
          maxLength={250}
          required
        />
      </Field>
      {!user && (
        <>
          <Field label="Correo electrónico">
            <input name="email" type="email" required autoComplete="off" />
          </Field>
          <Field
            label="Contraseña inicial"
            hint="Usa al menos 12 caracteres. Comunícala por el canal acordado."
          >
            <input
              name="password"
              type="password"
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              required
            />
          </Field>
        </>
      )}
      <div className="section-label">
        <h3>Roles asignados</h3>
        <p>La cuenta distribuidora tiene un rol exclusivo.</p>
      </div>
      {Object.entries(roleLabels).map(([code, title]) => (
        <label className="check-row" key={code}>
          <input
            type="checkbox"
            checked={roles.includes(code)}
            disabled={own || distributor}
            onChange={() =>
              setRoles((old) =>
                code === "DISTRIBUTOR"
                  ? ["DISTRIBUTOR"]
                  : old.includes(code)
                    ? old.filter((r) => r !== code)
                    : [...old.filter((r) => r !== "DISTRIBUTOR"), code],
              )
            }
          />
          {title}
        </label>
      ))}
      {user && !own && !distributor && (
        <Field label="Estado de cuenta">
          <select name="status" defaultValue={user.status}>
            <option value="ACTIVE">Activo</option>
            <option value="INACTIVE">Inactivo</option>
          </select>
        </Field>
      )}
      {own && (
        <p className="hint">
          Los permisos de tu propia cuenta están protegidos.
        </p>
      )}
      {distributor && (
        <p className="hint">
          El acceso de un distribuidor se revoca desde su baja comercial.
        </p>
      )}
    </Form>
  );
}
type Resource = "products" | "catalogs" | "zones";
type ResourceRow = Product | Catalog | Zone;
const labels = {
  products: [
    "Productos",
    "Gestiona el portafolio y su disponibilidad comercial.",
    "producto",
  ],
  catalogs: [
    "Catálogos comerciales",
    "Organiza los productos que ofrecerás en tus acuerdos.",
    "catálogo",
  ],
  zones: ["Zonas", "Organiza la cobertura de tu red comercial.", "zona"],
};
export function Resources({ resource }: { resource: Resource }) {
  const [page, setPage] = useState(1),
    [editing, setEditing] = useState<ResourceRow | "new" | null>(null),
    [membership, setMembership] = useState<Catalog | null>(null),
    [message, setMessage] = useState("");
  const result = useApi<ResourceRow[]>(`admin/${resource}?page=${page}`);
  const [title, description, singular] = labels[resource];
  return (
    <>
      <Heading
        eyebrow="ADMINISTRACIÓN"
        title={title}
        description={description}
        action={
          <button className="button" onClick={() => setEditing("new")}>
            <Icon name="plus" />
            Crear {singular}
          </button>
        }
      />
      <Notice message={message} kind="success" />
      <section className="panel">
        <Notice message={result.error} />
        {result.loading ? (
          <Loading />
        ) : result.data?.data.length ? (
          <>
            <Table
              heads={
                resource === "products"
                  ? [
                      "Producto",
                      "SKU",
                      "Precio base",
                      "Stock disponible",
                      "Estado",
                      "Acciones",
                    ]
                  : resource === "catalogs"
                    ? ["Catálogo", "Descripción", "Estado", "Acciones"]
                    : ["Zona", "Acciones"]
              }
            >
              {result.data.data.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.name}</strong>
                    {"category" in row && <small>{row.category}</small>}
                  </td>
                  {"sku" in row && (
                    <>
                      <td>{row.sku}</td>
                      <td>S/ {Number(row.base_price).toFixed(2)}</td>
                      <td>{row.stock_simulated}</td>
                    </>
                  )}
                  {resource === "catalogs" && "description" in row && (
                    <td>{row.description || "—"}</td>
                  )}
                  {"status" in row && (
                    <td>
                      <Badge status={row.status} />
                    </td>
                  )}
                  <td>
                    <div className="row-actions">
                      <button
                        className="text-button"
                        onClick={() => setEditing(row)}
                      >
                        Editar
                      </button>
                      {resource === "catalogs" && (
                        <button
                          className="text-button"
                          onClick={() => setMembership(row as Catalog)}
                        >
                          Productos
                        </button>
                      )}
                    </div>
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
          <Empty title={"Aún no hay " + title.toLowerCase()} />
        )}
      </section>
      {editing && (
        <Modal
          title={editing === "new" ? "Crear " + singular : "Editar " + singular}
          onClose={() => setEditing(null)}
        >
          <ResourceForm
            resource={resource}
            row={editing === "new" ? null : editing}
            close={() => setEditing(null)}
            saved={() => {
              setEditing(null);
              setMessage("Registro guardado correctamente.");
              result.reload();
            }}
          />
        </Modal>
      )}
      {membership && (
        <Modal
          title={"Productos de " + membership.name}
          wide
          onClose={() => setMembership(null)}
        >
          <CatalogMembership
            catalog={membership}
            close={() => setMembership(null)}
            saved={() => {
              setMembership(null);
              setMessage("Productos del catálogo actualizados.");
            }}
          />
        </Modal>
      )}
    </>
  );
}
function ResourceForm({
  resource,
  row,
  close,
  saved,
}: {
  resource: Resource;
  row: ResourceRow | null;
  close: () => void;
  saved: () => void;
}) {
  const product = row && "sku" in row ? row : null;
  return (
    <Form
      onCancel={close}
      submit={async (data) => {
        const body: Record<string, unknown> = { name: value(data, "name") };
        if (resource !== "zones") {
          body.description = value(data, "description");
          body.status = value(data, "status");
        }
        if (resource === "products") {
          body.sku = value(data, "sku");
          body.category = value(data, "category");
          body.base_price = number(data, "base_price");
          body.stock_simulated = number(data, "stock_simulated");
        }
        await api(`admin/${resource}${row ? "/" + row.id : ""}`, {
          method: row ? "PATCH" : "POST",
          body,
        });
        saved();
      }}
    >
      <Field label="Nombre">
        <input name="name" defaultValue={row?.name} required maxLength={250} />
      </Field>
      {resource !== "zones" && (
        <Field label="Descripción">
          <textarea
            name="description"
            defaultValue={row && "description" in row ? row.description : ""}
            maxLength={3000}
          />
        </Field>
      )}
      {resource === "products" && (
        <>
          <div className="form-grid">
            <Field label="SKU">
              <input
                name="sku"
                defaultValue={product?.sku}
                required
                maxLength={250}
              />
            </Field>
            <Field label="Categoría">
              <input
                name="category"
                defaultValue={product?.category}
                required
                maxLength={250}
              />
            </Field>
            <Field label="Precio base (S/)">
              <input
                name="base_price"
                type="number"
                min={0}
                step="0.01"
                defaultValue={product?.base_price}
                required
              />
            </Field>
            <Field
              label="Unidades disponibles"
              hint="Disponibilidad después de reservas."
            >
              <input
                name="stock_simulated"
                type="number"
                min={0}
                step="1"
                defaultValue={product?.stock_simulated ?? 0}
                required
              />
            </Field>
          </div>
        </>
      )}
      {resource !== "zones" && (
        <Field label="Estado">
          <select
            name="status"
            defaultValue={row && "status" in row ? row.status : "ACTIVE"}
          >
            <option value="ACTIVE">Activo</option>
            <option value="INACTIVE">Inactivo</option>
          </select>
        </Field>
      )}
    </Form>
  );
}
function CatalogMembership({
  catalog,
  close,
  saved,
}: {
  catalog: Catalog;
  close: () => void;
  saved: () => void;
}) {
  const result = useApi<{ products: Product[]; selected: string[] }>(
    "admin/catalogs/" + catalog.id + "/products",
  );
  return result.loading ? (
    <Loading />
  ) : result.error ? (
    <Notice message={result.error} />
  ) : (
    result.data && (
      <Form
        onCancel={close}
        submit={async (data) => {
          await api("admin/catalogs/" + catalog.id + "/products", {
            method: "PUT",
            body: { product_ids: data.getAll("products") },
          });
          saved();
        }}
      >
        <p className="hint">
          Selecciona los productos que formarán parte de este catálogo.
        </p>
        <div className="check-grid">
          {result.data.data.products.map((p) => (
            <label key={p.id} className="scope-check">
              <input
                type="checkbox"
                name="products"
                value={p.id}
                defaultChecked={result.data!.data.selected.includes(p.id)}
              />
              <span>
                {p.name}
                <small>
                  {p.sku} · {p.status === "ACTIVE" ? "Activo" : "Inactivo"}
                </small>
              </span>
            </label>
          ))}
        </div>
      </Form>
    )
  );
}
type AuditRow = {
  id: string;
  actor_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  before_data: unknown;
  after_data: unknown;
  created_at: string;
};
export function Audit() {
  const [page, setPage] = useState(1),
    [entity, setEntity] = useState(""),
    [selected, setSelected] = useState<AuditRow | null>(null);
  const result = useApi<AuditRow[]>(
    `admin/audit-logs?page=${page}${entity ? "&entity_type=" + entity : ""}`,
  );
  return (
    <>
      <Heading
        eyebrow="TRAZABILIDAD"
        title="Auditoría"
        description="Consulta los cambios y decisiones realizados en el portal."
      />
      <section className="panel">
        <div className="toolbar">
          <select
            value={entity}
            aria-label="Filtrar por entidad"
            onChange={(e) => {
              setEntity(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Todas las entidades</option>
            {[
              "distributors",
              "orders",
              "profiles",
              "products",
              "catalogs",
              "zones",
              "roles",
              "menus",
              "dispatches",
              "shipping_guides",
              "invoices",
              "payments",
              "credit_notes",
              "collection_notifications",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        <Notice message={result.error} />
        {result.loading ? (
          <Loading />
        ) : result.data?.data.length ? (
          <>
            <Table
              heads={["Fecha", "Acción", "Entidad", "Registro", "Acciones"]}
            >
              {result.data.data.map((a) => (
                <tr key={a.id}>
                  <td>{day(a.created_at)}</td>
                  <td>
                    <strong>{a.action}</strong>
                  </td>
                  <td>{a.entity_type}</td>
                  <td>
                    <code>{a.entity_id.slice(0, 8)}</code>
                  </td>
                  <td>
                    <button
                      className="text-button"
                      onClick={() => setSelected(a)}
                    >
                      Ver cambios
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
          <Empty title="Aún no hay operaciones auditadas" />
        )}
      </section>
      {selected && (
        <Modal
          title="Detalle de auditoría"
          onClose={() => setSelected(null)}
          wide
        >
          <p>
            {selected.action} · {day(selected.created_at)}
          </p>
          <p className="hint">Actor: {selected.actor_id ?? "Sistema"}</p>
          <h3>Antes</h3>
          <pre className="audit-json">
            {JSON.stringify(selected.before_data, null, 2) ??
              "Sin datos previos"}
          </pre>
          <h3>Después</h3>
          <pre className="audit-json">
            {JSON.stringify(selected.after_data, null, 2)}
          </pre>
        </Modal>
      )}
    </>
  );
}
