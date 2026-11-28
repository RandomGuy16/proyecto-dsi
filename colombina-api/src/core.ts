import type { SupabaseClient } from "@supabase/supabase-js";
import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export interface Principal {
  id: string;
  roles: string[];
  scopes: string[];
  level: number;
}
declare global {
  namespace Express {
    interface Request {
      principal: Principal;
    }
  }
}
export function can(user: Principal, scope: string) {
  return user.scopes.includes("*") || user.scopes.includes(scope);
}
export function authorize(scope: string) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!can(req.principal, scope))
      throw new ApiError(403, "FORBIDDEN", "Permiso insuficiente");
    next();
  };
}
export function databaseError(error: {
  code?: string;
  message: string;
}): never {
  const statuses: Record<string, number> = {
    "42501": 403,
    P0002: 404,
    "23505": 409,
    "23503": 422,
    "23514": 422,
    "22023": 409,
    "22P02": 422,
    "22007": 422,
    "22008": 422,
    "23502": 422,
    "22003": 422,
  };
  const status = statuses[error.code ?? ""] ?? 500;
  const message =
    status === 500
      ? "No se pudo completar la operación"
      : error.code === "23505"
        ? "El registro ya existe"
        : error.code === "23503"
          ? "Referencia inexistente o registro en uso"
          : error.code === "23514" || error.code === "23502"
            ? "Los datos no cumplen las restricciones"
            : error.message;
  throw new ApiError(
    status,
    status === 500 ? "DATABASE_ERROR" : "BUSINESS_RULE",
    message,
  );
}
export async function rpc(
  db: SupabaseClient,
  name: string,
  args: Record<string, unknown>,
) {
  const { data, error } = await db.rpc(name, args);
  if (error) databaseError(error);
  return data;
}
export const uuid = z.uuid();
export const idOf = (req: Request) => uuid.parse(req.params.id);
export const textField = z.string().trim().min(1).max(250);
export const date = z.iso.date();
export const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export function pageOf(req: Request) {
  const p = pagination.parse(req.query);
  return { ...p, from: (p.page - 1) * p.limit, to: p.page * p.limit - 1 };
}
export function success(res: Response, data: unknown, status = 200) {
  return res.status(status).json({ data });
}
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof z.ZodError) {
    res
      .status(422)
      .json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Datos inválidos",
          details: err.issues,
          request_id: req.headers["x-request-id"],
        },
      });
    return;
  }
  const parserStatus = (
    err as {
      status?: number;
    }
  )?.status;
  const error =
    err instanceof ApiError
      ? err
      : parserStatus === 400
        ? new ApiError(400, "REQUEST_ERROR", "JSON inválido")
        : parserStatus === 413
          ? new ApiError(
              413,
              "PAYLOAD_TOO_LARGE",
              "El cuerpo de la solicitud excede 128 KB",
            )
          : new ApiError(500, "INTERNAL_ERROR", "Error interno");
  if (error.status >= 500)
    console.error({
      requestId: req.headers["x-request-id"],
      message: err instanceof Error ? err.message : "Unknown error",
    });
  res
    .status(error.status)
    .json({
      error: {
        code: error.code,
        message: error.message,
        request_id: req.headers["x-request-id"],
      },
    });
}
