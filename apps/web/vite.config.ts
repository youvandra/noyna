import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { compile, type Nav } from "./src/docs/compile";

// index.html reads %VITE_SITE_URL% for absolute link-preview URLs; same default as src/lib/env.ts.
process.env.VITE_SITE_URL ??= "http://localhost:5173";

// /docs: docs/nav.json and the markdown it names, compiled here (src/docs/compile.ts).
// virtual:docs is the pages; virtual:docs-search the search index, loaded when search opens.
function docs(): Plugin {
  const root = resolve(__dirname, "../../docs");
  const ids = { "virtual:docs": "\0virtual:docs", "virtual:docs-search": "\0virtual:docs-search" } as const;
  const build = () => {
    const nav = JSON.parse(readFileSync(resolve(root, "nav.json"), "utf8")) as Nav;
    const files = nav.sections.flatMap((s) => s.items.flatMap((i) => ("file" in i ? [i.file] : [])));
    return { files, ...compile(nav, (f) => readFileSync(resolve(root, f), "utf8")) };
  };
  return {
    name: "noyna-docs",
    resolveId: (id) => (id in ids ? ids[id as keyof typeof ids] : undefined),
    load(id) {
      if (id !== ids["virtual:docs"] && id !== ids["virtual:docs-search"]) return;
      const out = build();
      this.addWatchFile(resolve(root, "nav.json"));
      for (const f of out.files) this.addWatchFile(resolve(root, f));
      return id === ids["virtual:docs"]
        ? `export const docs = ${JSON.stringify(out.docs)};`
        : `export const index = ${JSON.stringify(out.index)};`;
    },
    handleHotUpdate({ file, server }) {
      if (!file.startsWith(root)) return;
      for (const id of Object.values(ids)) {
        const m = server.moduleGraph.getModuleById(id);
        if (m) server.moduleGraph.invalidateModule(m);
      }
      server.ws.send({ type: "full-reload" });
    },
  };
}

// In dev, /api goes to the API on the box (or API_PROXY, e.g. a local API on 127.0.0.1:8788).
export default defineConfig({
  plugins: [react(), tailwindcss(), docs()],
  server: {
    proxy: {
      "/api": { target: process.env.API_PROXY ?? "https://54-163-21-251.sslip.io", changeOrigin: true },
    },
  },
});
