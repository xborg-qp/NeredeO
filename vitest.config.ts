// Sade: Test koşucusunun ayarlarını tutar.
// Teknik: Vitest node ortamı, .next/dist/.cache dışlama ve @ takma adı src/ klasörüne bağlanır.
import { configDefaults, defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    exclude: [...configDefaults.exclude, ".next/**", "dist/**", ".cache/**"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
