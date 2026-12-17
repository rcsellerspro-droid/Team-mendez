import type { NextConfig } from "next";

// Cache Components queda desactivado a propósito: casi todas las páginas
// muestran datos privados por usuario y se renderizan en cada petición.
// Así ningún dato de un alumno puede quedar en una caché compartida.
const nextConfig: NextConfig = {
  // Las fotos se reducen en el celular antes de subirlas (≈ 300 KB);
  // 4 MB deja margen sin superar el límite de las funciones de Vercel.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
