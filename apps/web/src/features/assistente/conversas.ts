import type { ConversaResumo } from '@/api/assistente';
import { dataLocalISO, diferencaEmDias } from '@/domain/datas';

// Lista do histórico agrupada por quando foi a última mensagem, como nos apps de conversa

export interface GrupoConversas {
  rotulo: 'Hoje' | 'Ontem' | 'Últimos 7 dias' | 'Mais antigas';
  conversas: ConversaResumo[];
}

const ORDEM: GrupoConversas['rotulo'][] = ['Hoje', 'Ontem', 'Últimos 7 dias', 'Mais antigas'];

function rotuloDe(dias: number): GrupoConversas['rotulo'] {
  if (dias <= 0) return 'Hoje';
  if (dias === 1) return 'Ontem';
  return dias < 7 ? 'Últimos 7 dias' : 'Mais antigas';
}

export function agruparConversas(conversas: readonly ConversaResumo[], hoje = new Date()): GrupoConversas[] {
  const diaDeHoje = dataLocalISO(hoje);
  const grupos = new Map<GrupoConversas['rotulo'], ConversaResumo[]>();
  for (const c of conversas) {
    const rotulo = rotuloDe(diferencaEmDias(dataLocalISO(new Date(c.updatedAt)), diaDeHoje));
    grupos.set(rotulo, [...(grupos.get(rotulo) ?? []), c]);
  }
  return ORDEM.filter((r) => grupos.has(r)).map((rotulo) => ({ rotulo, conversas: grupos.get(rotulo)! }));
}
