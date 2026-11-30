import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { dashboardKey } from '@/api/keys';
import type { AiCenter } from '@/api/types';

// Central da IA pronta da API (GET /dashboard/ai-center); recarrega sozinha a cada lançamento salvo
export function useCentral() {
  return useQuery({
    queryKey: [...dashboardKey, 'ai-center'],
    queryFn: ({ signal }) => api<AiCenter>('/dashboard/ai-center', { signal }),
  });
}
