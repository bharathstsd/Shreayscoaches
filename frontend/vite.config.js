import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",          // the app shows "A new version is ready · Update now" (no reload in the middle of a form)
      injectRegister: false,           // registered in src/pwa.jsx
      includeAssets: ["icon-192.png", "icon-512.png", "icon-maskable-192.png", "icon-maskable-512.png", "apple-touch-icon.png", "shortcut-*.png", "logo.png", "favicon-64.png"],
      manifest: {
        name: "Shreyas Training System",
        short_name: "Shreyas",
        description: "Coupon & referral tracking for Shreyas Wellness World clubs",
        theme_color: "#0F3B32",
        background_color: "#F6F3EC",
        id: "/",
        scope: "/",
        start_url: "/",
        lang: "en-IN",
        dir: "ltr",
        display: "standalone",
        display_override: ["standalone", "minimal-ui"],
        orientation: "any",
        categories: ["business", "health", "productivity"],
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
          { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        // long-press the home-screen icon
        shortcuts: [
          { name: "Coupon desk", short_name: "Desk", description: "Issue a coupon or record a visit", url: "/#desk", icons: [{ src: "/shortcut-desk.png", sizes: "96x96" }] },
          { name: "Customers", short_name: "Customers", url: "/#customers", icons: [{ src: "/shortcut-customers.png", sizes: "96x96" }] },
          { name: "3-day trials", short_name: "Trials", url: "/#trials", icons: [{ src: "/shortcut-programs.png", sizes: "96x96" }] },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png}", "**/noto-sans-telugu-telugu-*.woff2"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//, /^\/django-admin\//, /^\/static\//, /\.(xlsx|csv|pdf)(\?.*)?$/],
        cleanupOutdatedCaches: true,
        // API calls always go to the server (no stale coupon data). Only the fonts are cached so the app looks right offline.
        runtimeCaching: [
          { urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i, handler: "StaleWhileRevalidate", options: { cacheName: "google-fonts-css" } },
          { urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i, handler: "CacheFirst",
            options: { cacheName: "google-fonts", expiration: { maxEntries: 20, maxAgeSeconds: 365 * 24 * 3600 }, cacheableResponse: { statuses: [0, 200] } } },
        ],
      },
    }),
  ],
  server: { proxy: { "/api": "http://127.0.0.1:8000" } },
});
