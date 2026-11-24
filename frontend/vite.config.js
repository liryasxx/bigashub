import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icons/*.png", "images/rice/*.jpg"],
      manifest: {
        id: "/",
        name: "BigasHub — Rice for your table",
        short_name: "BigasHub",
        description: "Shop rice by the kilo or sack.",
        theme_color: "#162a3a",
        background_color: "#ffffff",
        display: "standalone",
        start_url: "/",
        scope: "/",
        icons: [
          {
            src: "/icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api(?:\/|$)/, /^\/api-docs(?:\/|$)/],
        runtimeCaching: [
          {
            urlPattern: ({ url, request }) =>
              request.method === "GET" &&
              url.origin === self.location.origin &&
              /^\/api\/v1\/(products(?:\/[^/]+)?|categories)$/.test(
                url.pathname,
              ),
            handler: "NetworkFirst",
            options: {
              cacheName: "bigashub-public-catalog-v1",
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 60, maxAgeSeconds: 86400 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  build: { outDir: "dist" },
  server: { host: "0.0.0.0" },
});
