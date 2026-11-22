// Painel fechado no site publicado até o login de verdade existir. Liberado em desenvolvimento
// ou com VITE_PAINEL_LIBERADO=true.
export const PAINEL_LIBERADO = import.meta.env.DEV || import.meta.env.VITE_PAINEL_LIBERADO === 'true';
