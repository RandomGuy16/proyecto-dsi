import { Router, type RequestHandler } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  ApiError,
  authorize,
  can,
  rpc,
  success,
  textField,
  uuid,
} from "../core.js";
import type { FulfillmentSimulators } from "../simulators.js";

const amount = z.number().positive().max(999999999999).multipleOf(0.01);

function requireAnyScope(scopes: string[]): RequestHandler {
  return (req, _res, next) => {
    if (!scopes.some((scope) => can(req.principal, scope)))
      throw new ApiError(403, "FORBIDDEN", "Permiso insuficiente");
    next();
  };
}

export function dispatchRoutes(
  db: SupabaseClient,
  simulators: FulfillmentSimulators,
) {
  const router = Router();

  router.get("/orders", authorize("dispatch:read"), async (req, res) =>
    success(
      res,
      await rpc(db, "list_dispatch_candidates", {
        p_actor: req.principal.id,
      }),
    ),
  );
  router.get("/", requireAnyScope(["dispatch:read", "dispatch:read-own"]), async (req, res) =>
    success(
      res,
      await rpc(db, "list_dispatches", { p_actor: req.principal.id }),
    ),
  );
  router.post("/", authorize("dispatch:create"), async (req, res) => {
    const body = z
      .object({
        order_id: uuid,
        carrier_name: textField.max(150),
        scheduled_date: z.iso.date(),
      })
      .strict()
      .parse(req.body);
    success(
      res,
      await rpc(db, "create_dispatch", {
        p_actor: req.principal.id,
        p_order: body.order_id,
        p_carrier: body.carrier_name,
        p_date: body.scheduled_date,
      }),
      201,
    );
  });
  router.post("/:id/guide", authorize("tax-documents:issue"), async (req, res) => {
    const id = uuid.parse(req.params.id);
    z.object({}).strict().parse(req.body ?? {});
    const simulated = simulators.validateTaxDocument("GUIA");
    success(
      res,
      await rpc(db, "issue_shipping_guide", {
        p_actor: req.principal.id,
        p_dispatch: id,
        p_validation_code: simulated.validation_code,
      }),
      201,
    );
  });
  router.post("/:id/invoice", authorize("billing:issue"), async (req, res) => {
    const id = uuid.parse(req.params.id);
    z.object({}).strict().parse(req.body ?? {});
    const simulated = simulators.validateTaxDocument("FACT");
    success(
      res,
      await rpc(db, "issue_invoice", {
        p_actor: req.principal.id,
        p_dispatch: id,
        p_validation_code: simulated.validation_code,
      }),
      201,
    );
  });
  router.post("/:id/deliver", authorize("dispatch:deliver"), async (req, res) => {
    const id = uuid.parse(req.params.id);
    z.object({}).strict().parse(req.body ?? {});
    success(
      res,
      await rpc(db, "confirm_delivery", {
        p_actor: req.principal.id,
        p_dispatch: id,
      }),
    );
  });

  return router;
}

export function billingRoutes(db: SupabaseClient) {
  const router = Router();
  router.get(
    "/invoices",
    requireAnyScope(["billing:read", "account:read-own"]),
    async (req, res) =>
      success(
        res,
        await rpc(db, "list_invoices", {
          p_actor: req.principal.id,
          p_for_collections: false,
        }),
      ),
  );
  return router;
}

export function collectionsRoutes(
  db: SupabaseClient,
  simulators: FulfillmentSimulators,
) {
  const router = Router();
  router.get("/", authorize("collections:read"), async (req, res) =>
    success(
      res,
      await rpc(db, "list_invoices", {
        p_actor: req.principal.id,
        p_for_collections: true,
      }),
    ),
  );
  router.get("/report", authorize("collections:report"), async (req, res) =>
    success(
      res,
      await rpc(db, "collection_report", { p_actor: req.principal.id }),
    ),
  );
  router.get(
    "/notifications",
    authorize("collections:read"),
    async (req, res) =>
      success(
        res,
        await rpc(db, "list_collection_notifications", {
          p_actor: req.principal.id,
        }),
      ),
  );
  router.post(
    "/notifications",
    authorize("collections:notify"),
    async (req, res) => {
      const body = z
        .object({
          distributor_id: uuid,
          invoice_id: uuid.optional(),
          message: z.string().trim().min(1).max(1000),
        })
        .strict()
        .parse(req.body);
      success(
        res,
        await rpc(db, "create_collection_notification", {
          p_actor: req.principal.id,
          p_distributor: body.distributor_id,
          p_invoice: body.invoice_id ?? null,
          p_message: body.message,
        }),
        201,
      );
    },
  );
  router.post(
    "/invoices/:id/payments",
    authorize("payments:register"),
    async (req, res) => {
      const id = uuid.parse(req.params.id);
      const body = z
        .object({ amount, idempotency_key: uuid })
        .strict()
        .parse(req.body);
      const simulated = simulators.approveVirtualPayment({
        invoice_id: id,
        amount: body.amount,
      });
      success(
        res,
        await rpc(db, "register_virtual_payment", {
          p_actor: req.principal.id,
          p_invoice: id,
          p_amount: body.amount,
          p_key: body.idempotency_key,
          p_payment_reference: simulated.payment_reference,
        }),
        201,
      );
    },
  );
  router.post(
    "/invoices/:id/credit-notes",
    authorize("credit-notes:issue"),
    async (req, res) => {
      const id = uuid.parse(req.params.id);
      const body = z
        .object({ amount, reason: z.string().trim().min(1).max(1000) })
        .strict()
        .parse(req.body);
      const simulated = simulators.validateTaxDocument("NC");
      success(
        res,
        await rpc(db, "issue_credit_note", {
          p_actor: req.principal.id,
          p_invoice: id,
          p_amount: body.amount,
          p_reason: body.reason,
          p_validation_code: simulated.validation_code,
        }),
        201,
      );
    },
  );
  return router;
}
