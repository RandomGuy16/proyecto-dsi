import express from "express";
import { readFileSync } from "node:fs";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { authenticate, authRoutes } from "./auth.js";
import { ApiError, databaseError, errorHandler, success } from "./core.js";
import { distributorRoutes } from "./modules/distributors.js";
import { catalogRoutes, creditRoutes, orderRoutes } from "./modules/orders.js";
import { navigationRoutes, accessRoutes } from "./modules/navigation.js";
import { adminRoutes } from "./modules/admin.js";
import {
  billingRoutes,
  collectionsRoutes,
  dispatchRoutes,
} from "./modules/fulfillment.js";
import {
  localFulfillmentSimulators,
  type FulfillmentSimulators,
} from "./simulators.js";
export function createApp(
  db: SupabaseClient,
  publicClient: () => SupabaseClient,
  origins: string[],
  passwordRecoveryRedirectUrl = `${origins[0]}/nueva-contrasena`,
  simulators: FulfillmentSimulators = localFulfillmentSimulators,
) {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    const id = randomUUID();
    req.headers["x-request-id"] = id;
    res.setHeader("X-Request-Id", id);
    next();
  });
  app.use(helmet());
  app.use(
    cors({
      origin: origins,
      allowedHeaders: ["Authorization", "Content-Type"],
      exposedHeaders: ["X-Request-Id"],
    }),
  );
  app.use(express.json({ limit: "128kb" }));
  app.get("/openapi.json", (_req, res) =>
    res
      .type("application/json")
      .send(readFileSync(new URL("../openapi.json", import.meta.url), "utf8")),
  );
  app.get("/health", (_req, res) => success(res, { status: "ok" }));
  app.use(
    "/api",
    rateLimit({
      windowMs: 60000,
      limit: 300,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: {
        error: { code: "RATE_LIMITED", message: "Demasiadas solicitudes" },
      },
    }),
  );
  app.use(
    [
      "/api/v1/auth/login",
      "/api/v1/auth/refresh",
      "/api/v1/auth/password-recovery",
      "/api/v1/auth/password-recovery/complete",
    ],
    rateLimit({
      windowMs: 15 * 60000,
      limit: 50,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: {
        error: {
          code: "RATE_LIMITED",
          message: "Demasiados intentos de autenticación",
        },
      },
    }),
  );
  app.use(
    "/api/v1/auth",
    authRoutes(db, publicClient, passwordRecoveryRedirectUrl),
  );
  const api = express.Router();
  api.use(authenticate(db));
  api.get("/zones", async (_req, res) => {
    const { data, error } = await db.from("zones").select("*").order("name");
    if (error) databaseError(error);
    success(res, data);
  });
  api.use("/distributors", distributorRoutes(db));
  api.use("/catalog", catalogRoutes(db));
  api.use("/orders", orderRoutes(db));
  api.use("/credit", creditRoutes(db));
  api.use("/dispatch", dispatchRoutes(db, simulators));
  api.use("/billing", billingRoutes(db));
  api.use("/collections", collectionsRoutes(db, simulators));
  api.use("/navigation", navigationRoutes(db));
  api.use("/admin", accessRoutes(db));
  api.use("/admin", adminRoutes(db));
  app.use("/api/v1", api);
  app.use((_req, _res) => {
    throw new ApiError(404, "NOT_FOUND", "Ruta no encontrada");
  });
  app.use(errorHandler);
  return app;
}
