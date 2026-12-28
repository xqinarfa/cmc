import type { NextConfig } from "next";

// Subpath deploy, mis. "/cmc". Kosongkan untuk berjalan di root.
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  ...(basePath ? { basePath } : {}),
};

export default nextConfig;
