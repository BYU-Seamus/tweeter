// AI-assisted: see AI-ATTRIBUTION.md
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import viteTsconfigPaths from "vite-tsconfig-paths";
import svgrPlugin from "vite-plugin-svgr";
import viteCommonJs from "vite-plugin-commonjs";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  define: { "process.env.VITE_API_URL": JSON.stringify(loadEnv(mode, process.cwd(), "VITE_").VITE_API_URL || "") },
  plugins: [
    react(),
    viteTsconfigPaths(),
    svgrPlugin(),
    { ...viteCommonJs(), apply: "serve" },
  ],
  build: {
    commonjsOptions: {
      include: [/node_modules/, /tweeter-shared/],
    },
  },
  server: {
    open: true,
  },
}));
