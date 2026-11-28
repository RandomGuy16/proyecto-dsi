import "dotenv/config";
import { z } from "zod";
export const config = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    FRONTEND_URL: z.string().default("http://localhost:3000"),
    PASSWORD_RECOVERY_REDIRECT_URL: z
      .url()
      .default("http://localhost:3000/nueva-contrasena"),
    SUPABASE_URL: z.url(),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    SUPABASE_SECRET_KEY: z.string().min(1),
  })
  .parse(process.env);
