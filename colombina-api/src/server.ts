import { createClient } from "@supabase/supabase-js";
import { config } from "./config.js";
import { createApp } from "./app.js";
const options = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    // La recuperación termina en una página pública del navegador, que recibe
    // la sesión efímera en el fragmento de la URL.
    flowType: "implicit" as const,
  },
};
const db = createClient(
  config.SUPABASE_URL,
  config.SUPABASE_SECRET_KEY,
  options,
);
const app = createApp(
  db,
  () =>
    createClient(config.SUPABASE_URL, config.SUPABASE_PUBLISHABLE_KEY, options),
  config.FRONTEND_URL.split(",").map((v) => v.trim()),
  config.PASSWORD_RECOVERY_REDIRECT_URL,
);
export default app;
const server = app.listen(config.PORT, () =>
  console.log(`Colombina API escuchando en puerto ${config.PORT}`),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
  });
