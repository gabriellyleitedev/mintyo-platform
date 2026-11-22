import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './client';

// Erro 4xx é resposta definitiva (dado inválido, não encontrado): não adianta tentar de novo.
const shouldRetry = (failures: number, error: unknown) =>
  failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500);

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: shouldRetry },
      mutations: { retry: false },
    },
  });
}
