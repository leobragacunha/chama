/// <reference types="vite/client" />

// Tipos das variáveis de ambiente do app (modelo em .env.example, valores em .env.local).
// Só variáveis com o prefixo VITE_ chegam ao navegador; por isso aqui só entram valores públicos.
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
