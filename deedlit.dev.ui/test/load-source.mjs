// Loads a component from `src/` for the `node --test` suites. Node strips types
// but not JSX, so `.tsx` goes through Vite (already a devDependency). Rendering
// uses `react-dom/server`: enough for markup, ARIA and class assertions, but
// effects and events do not run.
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));

/** Import modules from `src/` (e.g. `"Gallery.tsx"`), returned in order. */
export async function loadSource(...paths) {
  const server = await createServer({
    root,
    configFile: false,
    appType: "custom",
    logLevel: "error",
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null }
  });
  try {
    return await Promise.all(paths.map((path) => server.ssrLoadModule(`/src/${path}`)));
  } finally {
    await server.close();
  }
}
