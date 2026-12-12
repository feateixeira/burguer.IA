import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig({
  server: {
    host: "::",
    port: 8080,
    // o serviço de WhatsApp guarda a sessão do Chrome aqui; arquivos travados derrubam o watcher
    watch: { ignored: ["**/whatsapp-service/**", "**/supabase/**", "**/scripts/**"] },
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
