import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";

export default defineConfig(async (env) => {
  const plugins = [
    tailwindcss(),
    tsconfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
      server: { entry: "server" },
      importProtection: {
        behavior: "error",
        client: {
          files: ["**/server/**"],
          specifiers: ["server-only"],
        },
      },
    }),
    viteReact(),
  ];

  // Nitro builds the SSR server for production. Cloudflare Workers is the default target.
  if (env.command === "build") {
    const { nitro } = await import("nitro/vite");
    plugins.push(
      nitro({
        defaultPreset:
          process.env["NITRO_PRESET"] ?? (process.env["VERCEL"] ? "vercel" : "cloudflare-module"),
      }),
    );
  }

  return {
    plugins,
    resolve: {
      // Vercel's Linux runtime cannot load the Windows native binary that ships
      // with the node libsql client; the HTTP client needs no native module.
      alias: [
        ...(process.env["NITRO_PRESET"] === "vercel" || process.env["VERCEL"]
          ? [{ find: /^@libsql\/client$/, replacement: "@libsql/client/web" }]
          : []),
        { find: "@", replacement: `${process.cwd()}/src` },
      ],
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
      ],
      ignoreOutdatedRequests: true,
    },
    server: {
      host: "::",
      port: 8080,
      // Fall forward to the next free port (8081, 8082, …) when another store
      // already holds 8080, rather than refusing to start. Note: APP_URL in
      // .env stays pinned to 8080, so auth links need it updated when shifted.
      strictPort: false,
    },
  };
});
