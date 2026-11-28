"use client";
import { useState } from "react";
import { api, useApi } from "@/lib/api";
import type { AccessModel, Menu, Role } from "@/lib/types";
import {
  Empty,
  Field,
  Form,
  Heading,
  Loading,
  Modal,
  Notice,
  Table,
  number,
  value,
} from "../ui";
export function Access() {
  const result = useApi<AccessModel>("admin/access-model");
  const [role, setRole] = useState("SALES_EXECUTIVE"),
    [editMenu, setEditMenu] = useState<Menu | null>(null),
    [success, setSuccess] = useState("");
  const model = result.data?.data;
  return (
    <>
      <Heading
        eyebrow="ADMINISTRACIÓN"
        title="Roles y accesos"
        description="Define qué puede hacer cada rol y qué opciones verá en el portal."
      />
      <Notice message={success} kind="success" />
      <Notice message={result.error} />
      {result.loading ? (
        <Loading />
      ) : model ? (
        <>
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Matriz de acceso</h2>
                <p>
                  Las asignaciones se guardan en la base de datos y quedan
                  auditadas.
                </p>
              </div>
            </div>
            <div
              className="role-tabs"
              role="group"
              aria-label="Rol a configurar"
            >
              {model.roles.map((r) => (
                <button
                  key={r.code}
                  onClick={() => {
                    setRole(r.code);
                    setSuccess("");
                  }}
                  className={role === r.code ? "role-tab selected" : "role-tab"}
                >
                  {r.name}
                  <small>Nivel {r.level}</small>
                </button>
              ))}
            </div>
            <RoleEditor
              key={role + JSON.stringify(model.roles)}
              model={model}
              role={model.roles.find((r) => r.code === role)!}
              saved={() => {
                setSuccess(
                  "Accesos actualizados. Se aplican en la siguiente solicitud de cada usuario.",
                );
                result.reload();
              }}
            />
          </section>
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Menús del portal</h2>
                <p>
                  Ajusta el título, el orden y la disponibilidad de cada opción.
                </p>
              </div>
            </div>
            <Table heads={["Menú", "Ruta", "Orden", "Estado", "Acciones"]}>
              {model.menus.map((m) => (
                <tr key={m.id}>
                  <td>
                    <strong>{m.title}</strong>
                  </td>
                  <td>
                    <code>{m.path}</code>
                  </td>
                  <td>{m.sort_order}</td>
                  <td>{m.active ? "Visible" : "Deshabilitado"}</td>
                  <td>
                    <button
                      className="text-button"
                      onClick={() => setEditMenu(m)}
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </Table>
          </section>
        </>
      ) : (
        <Empty />
      )}
      {editMenu && (
        <Modal title="Editar menú" onClose={() => setEditMenu(null)}>
          <Form
            onCancel={() => setEditMenu(null)}
            submit={async (data) => {
              await api("admin/menus/" + editMenu.id, {
                method: "PATCH",
                body: {
                  title: value(data, "title"),
                  icon: value(data, "icon"),
                  sort_order: number(data, "sort_order"),
                  active: data.has("active"),
                },
              });
              setEditMenu(null);
              result.reload();
            }}
          >
            <Field label="Título">
              <input
                name="title"
                defaultValue={editMenu.title}
                required
                maxLength={250}
              />
            </Field>
            <Field label="Icono">
              <select name="icon" defaultValue={editMenu.icon}>
                {[
                  "grid",
                  "users",
                  "store",
                  "bag",
                  "credit",
                  "check",
                  "settings",
                  "box",
                  "map",
                  "history",
                  "shield",
                ].map((i) => (
                  <option key={i}>{i}</option>
                ))}
              </select>
            </Field>
            <Field label="Orden">
              <input
                name="sort_order"
                type="number"
                defaultValue={editMenu.sort_order}
                min={0}
                max={10000}
                required
              />
            </Field>
            <label className="check-row">
              <input
                name="active"
                type="checkbox"
                defaultChecked={editMenu.active}
                disabled={["home", "access"].includes(editMenu.code)}
              />
              Menú habilitado
            </label>
            {["home", "access"].includes(editMenu.code) && (
              <input type="hidden" name="active" value="on" />
            )}
          </Form>
        </Modal>
      )}
    </>
  );
}
function RoleEditor({
  model,
  role,
  saved,
}: {
  model: AccessModel;
  role: Role;
  saved: () => void;
}) {
  const [scopes, setScopes] = useState(role.role_scopes.map((s) => s.scope)),
    [menus, setMenus] = useState(role.role_menus.map((m) => m.menu_id));
  const fixed = role.code === "ADMIN";
  const toggle = (values: string[], id: string) =>
    values.includes(id) ? values.filter((v) => v !== id) : [...values, id];
  const audience = role.code === "DISTRIBUTOR" ? "DISTRIBUTOR" : "INTERNAL";
  const allowed = (menu: Menu) =>
    !menu.menu_scopes?.length ||
    menu.menu_scopes.some(
      (s) => scopes.includes(s.scope) || scopes.includes("*"),
    );
  return (
    <div className="access-editor">
      <div className="access-summary">
        <strong>{role.name}</strong>
        <p>
          {fixed
            ? "El administrador conserva acceso completo para gestionar el sistema."
            : "Selecciona los permisos y los menús que necesita este rol. Un menú requiere un permiso compatible."}
        </p>
      </div>
      <Form
        label="Guardar accesos"
        submit={async () => {
          await api("admin/roles/" + role.code + "/access", {
            method: "PUT",
            body: { scopes, menu_ids: menus },
          });
          saved();
        }}
      >
        <div className="matrix-columns">
          <div>
            <h3>Permisos de operación</h3>
            {model.scopes
              .filter((s) => fixed || s.audience === audience)
              .map((s) => (
                <label className="scope-check" key={s.code}>
                  <input
                    type="checkbox"
                    disabled={fixed}
                    checked={scopes.includes(s.code)}
                    onChange={() => {
                      const next = toggle(scopes, s.code);
                      setScopes(next);
                      setMenus(
                        menus.filter((id) => {
                          const m = model.menus.find((m) => m.id === id);
                          return (
                            !m?.menu_scopes?.length ||
                            m.menu_scopes.some((ms) => next.includes(ms.scope))
                          );
                        }),
                      );
                    }}
                  />
                  <span>
                    {s.name}
                    <small>{s.code}</small>
                  </span>
                </label>
              ))}
          </div>
          <div>
            <h3>Menús visibles</h3>
            {model.menus.map((m) => (
              <label
                key={m.id}
                className={"scope-check " + (!allowed(m) ? "muted" : "")}
              >
                <input
                  type="checkbox"
                  disabled={fixed || !allowed(m) || m.code === "home"}
                  checked={menus.includes(m.id)}
                  onChange={() => setMenus(toggle(menus, m.id))}
                />
                <span>
                  {m.title}
                  <small>
                    {!allowed(m)
                      ? "Requiere un permiso adicional"
                      : m.active
                        ? m.path
                        : "Menú deshabilitado globalmente"}
                  </small>
                </span>
              </label>
            ))}
          </div>
        </div>
        {fixed && (
          <p className="hint">
            Esta configuración está protegida; no puede modificarse.
          </p>
        )}
        {fixed && <style>{".access-editor .form-actions{display:none}"}</style>}
      </Form>
    </div>
  );
}
