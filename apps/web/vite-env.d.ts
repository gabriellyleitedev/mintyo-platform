/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Endereço da API. Padrão: /api/v1 (em desenvolvimento o Vite repassa para localhost:3000) */
  readonly VITE_API_URL?: string;
}
