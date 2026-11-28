"use client";
import { useState } from "react";
import Link from "next/link";
import { api, useApi } from "@/lib/api";
import { money, today, type Product, type Order } from "@/lib/types";
import {
  Empty,
  Field,
  Form,
  Heading,
  Loading,
  Notice,
  Pagination,
  Table,
  value,
} from "../ui";
import { Icon } from "../icons";
type CatalogData = {
  agreement_id: string;
  payment_method: "CASH" | "CREDIT";
  products: Product[];
};
export function CatalogScreen({
  create,
  canCreate,
}: {
  create: boolean;
  canCreate: boolean;
}) {
  const [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState(""),
    [cart, setCart] = useState<
      Record<string, { product: Product; quantity: number }>
    >({}),
    [created, setCreated] = useState<Order | null>(null),
    [selected, setSelected] = useState<Product | null>(null);
  const result = useApi<CatalogData>(
    `catalog?page=${page}&limit=12&search=${encodeURIComponent(filter)}`,
    true,
  );
  function quantity(p: Product, n: number) {
    setCart((old) => {
      const next = { ...old };
      if (n <= 0) delete next[p.id];
      else
        next[p.id] = {
          product: p,
          quantity: Math.min(Math.floor(n), p.stock_simulated, 1000000),
        };
      return next;
    });
  }
  const lines = Object.values(cart);
  const total = lines.reduce(
    (sum, l) =>
      sum +
      Math.round(
        Number(l.product.base_price) *
          l.quantity *
          (1 - Number(l.product.discount_percentage ?? 0) / 100) *
          100,
      ) /
        100,
    0,
  );
  return (
    <>
      <Heading
        eyebrow="TU PORTAFOLIO COMERCIAL"
        title={create ? "Nuevo pedido" : "Catálogo personalizado"}
        description={
          create
            ? "Selecciona tus productos y registra tu próximo pedido."
            : "Productos y condiciones comerciales preparados para tu negocio."
        }
        action={
          !create &&
          canCreate && (
            <Link href="/portal/nuevo-pedido" className="button">
              <Icon name="plus" />
              Crear pedido
            </Link>
          )
        }
      />
      {created ? (
        <section className="panel order-success">
          <span className="success-icon">
            <Icon name="check" size={32} />
          </span>
          <h2>Tu pedido fue registrado</h2>
          <p>
            {created.order_number} · {money(created.total)}
          </p>
          <p>
            {created.status === "PENDING_CREDIT"
              ? "El equipo de Contabilidad evaluará tu solicitud de crédito."
              : "Tu pedido está confirmado y listo para su formalización."}
          </p>
          <div className="form-actions">
            <Link className="button" href="/portal/mis-pedidos">
              Ver mis pedidos
            </Link>
            <button
              className="button secondary"
              onClick={() => setCreated(null)}
            >
              Crear otro pedido
            </button>
          </div>
        </section>
      ) : (
        <div className={create ? "catalog-layout" : "catalog-full"}>
          <section>
            <form
              className="toolbar catalog-toolbar"
              onSubmit={(e) => {
                e.preventDefault();
                setFilter(search);
                setPage(1);
              }}
            >
              <div className="search-box">
                <Icon name="search" />
                <input
                  placeholder="Buscar productos por nombre"
                  aria-label="Buscar productos"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button className="text-button">Buscar</button>
              </div>
              {result.data && (
                <span className="hint">
                  {result.data.meta?.total ?? 0} productos disponibles
                </span>
              )}
            </form>
            <Notice message={result.error} />
            {result.loading ? (
              <Loading />
            ) : result.data?.data.products.length ? (
              <>
                <div className="product-grid">
                  {result.data.data.products.map((p) => (
                    <article className="product-card" key={p.id}>
                      <div
                        className={
                          "product-visual visual-" +
                          (p.category === "Galletas"
                            ? "gold"
                            : p.category === "Chocolatería"
                              ? "brown"
                              : "red")
                        }
                      >
                        <span>{p.category}</span>
                        <Icon name="box" size={58} />
                        <strong>{p.name}</strong>
                      </div>
                      <div className="product-body">
                        <small className="sku">{p.sku}</small>
                        <h3>{p.name}</h3>
                        <p>{p.description || p.category}</p>
                        <div className="product-price">
                          <strong>{money(p.final_price)}</strong>
                          {Number(p.discount_percentage) > 0 && (
                            <span>{p.discount_percentage}% de descuento</span>
                          )}
                        </div>
                        <small className="stock">
                          Disponible: {p.stock_simulated} unidades
                        </small>
                        {create ? (
                          <div className="quantity">
                            <button
                              aria-label={"Quitar una unidad de " + p.name}
                              disabled={!cart[p.id]}
                              onClick={() =>
                                quantity(p, (cart[p.id]?.quantity ?? 0) - 1)
                              }
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min={0}
                              max={Math.min(p.stock_simulated, 1000000)}
                              aria-label={"Cantidad de " + p.name}
                              value={cart[p.id]?.quantity ?? 0}
                              onChange={(e) =>
                                quantity(p, Number(e.target.value))
                              }
                            />
                            <button
                              aria-label={"Agregar una unidad de " + p.name}
                              disabled={
                                p.stock_simulated === 0 ||
                                (cart[p.id]?.quantity ?? 0) >= p.stock_simulated
                              }
                              onClick={() =>
                                quantity(p, (cart[p.id]?.quantity ?? 0) + 1)
                              }
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            className="button secondary small"
                            onClick={() =>
                              setSelected(selected?.id === p.id ? null : p)
                            }
                          >
                            Ver detalle
                          </button>
                        )}
                        {selected?.id === p.id && (
                          <p className="product-detail">
                            {p.description || "Sin descripción adicional."}{" "}
                            Precio base: {money(p.base_price)}. Descuento
                            vigente: {p.discount_percentage}%.
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
                <Pagination
                  page={page}
                  onChange={setPage}
                  total={result.data.meta?.total ?? 0}
                  limit={12}
                />
              </>
            ) : (
              !result.error && (
                <Empty
                  title="No hay productos para mostrar"
                  description="Prueba otra búsqueda o consulta con tu ejecutivo de ventas."
                />
              )
            )}
          </section>
          {create && (
            <aside className="cart panel">
              <div className="panel-head">
                <div>
                  <h2>Resumen de pedido</h2>
                  <p>{lines.length} productos seleccionados</p>
                </div>
                <Icon name="bag" />
              </div>
              {lines.length ? (
                <>
                  <div className="cart-items">
                    {lines.map((l) => (
                      <div className="cart-item" key={l.product.id}>
                        <div>
                          <strong>{l.product.name}</strong>
                          <small>{l.quantity} unidades</small>
                        </div>
                        <button
                          className="text-button"
                          onClick={() => quantity(l.product, 0)}
                        >
                          Quitar
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="cart-total">
                    <span>Total estimado</span>
                    <strong>{money(total)}</strong>
                  </div>
                  <Form
                    label="Enviar pedido"
                    submit={async (data) => {
                      const order = await api<Order>("orders", {
                        method: "POST",
                        body: {
                          payment_method: value(data, "payment_method"),
                          requested_delivery_date: value(
                            data,
                            "requested_delivery_date",
                          ),
                          items: lines.map((l) => ({
                            product_id: l.product.id,
                            quantity: l.quantity,
                          })),
                        },
                      });
                      setCreated(order.data);
                      setCart({});
                      result.reload();
                    }}
                  >
                    <Field label="Modalidad de pago">
                      <select name="payment_method">
                        <option value="CASH">Contado</option>
                        {result.data?.data.payment_method === "CREDIT" && (
                          <option value="CREDIT">Crédito</option>
                        )}
                      </select>
                    </Field>
                    <Field label="Fecha de entrega solicitada">
                      <input
                        type="date"
                        name="requested_delivery_date"
                        min={today()}
                        required
                      />
                    </Field>
                    <p className="hint">
                      El importe y la disponibilidad se confirman al enviar el
                      pedido.
                    </p>
                  </Form>
                </>
              ) : (
                <Empty
                  title="Tu pedido empieza aquí"
                  description="Agrega productos usando sus controles de cantidad."
                />
              )}
            </aside>
          )}
        </div>
      )}
    </>
  );
}
