import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  // Use the compiler API: this environment does not capture nested tsc stdout.
  experimental: { useTypeScriptCli: false },
};
export default nextConfig;
