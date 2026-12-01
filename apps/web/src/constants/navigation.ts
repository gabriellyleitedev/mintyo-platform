import { LayoutGrid, Sparkles, ArrowLeftRight, ReceiptText, TrendingUp, PieChart, Settings, type LucideIcon } from 'lucide-react';

// Fonte única das rotas do app
export const ROUTES = {
  visaoGeral: '/visao-geral',
  centralIA: '/central-ia',
  lancamento: '/movimentacoes',
  contas: '/contas',
  // Caixa: a evolução do saldo e o fluxo projetado, em abas
  evolucaoSaldo: '/caixa',
  resultado: '/resultado',
  fluxoProjetado: '/caixa/projetado',
  configuracoes: '/configuracoes',
} as const;

export type Rota = (typeof ROUTES)[keyof typeof ROUTES];

/** Endereços antigos que ainda podem estar salvos ou em links */
export const ROTAS_ANTIGAS: Record<string, Rota> = {
  '/lancamento': ROUTES.lancamento,
  '/evolucao-saldo': ROUTES.evolucaoSaldo,
  '/fluxo-projetado': ROUTES.fluxoProjetado,
};

/** O item do menu fica aceso também nas telas de dentro dele (/caixa/projetado acende Caixa) */
export const rotaAtiva = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export interface NavItem {
  /** Rótulo na Sidebar e na busca */
  name: string;
  /** Rótulo no MobileDock */
  shortLabel: string;
  href: Rota;
  icon: LucideIcon;
  /** Grupo na Sidebar */
  section: 'Geral' | 'Sistema';
  /** Aparece em "Sugestões" na busca */
  sugestao?: boolean;
  /** Frase curta do que a tela mostra (menu do celular) */
  descricao: string;
  /** Tela ainda não construída */
  emBreve?: boolean;
}

// "Relatório de Movimentação" foi removido
export const NAV_ITEMS: readonly NavItem[] = [
  { name: 'Visão Geral', shortLabel: 'Início', href: ROUTES.visaoGeral, icon: LayoutGrid, section: 'Geral', sugestao: true, descricao: 'Resumo do seu dinheiro' },
  { name: 'Central da IA', shortLabel: 'IA', href: ROUTES.centralIA, icon: Sparkles, section: 'Geral', sugestao: true, descricao: 'O que a IA fez, sugere e espera você' },
  { name: 'Movimentações', shortLabel: 'Lançar', href: ROUTES.lancamento, icon: ArrowLeftRight, section: 'Geral', sugestao: true, descricao: 'Tudo o que entrou e saiu' },
  { name: 'Contas', shortLabel: 'Contas', href: ROUTES.contas, icon: ReceiptText, section: 'Geral', sugestao: true, descricao: 'A receber, a pagar e de quem' },
  { name: 'Caixa', shortLabel: 'Caixa', href: ROUTES.evolucaoSaldo, icon: TrendingUp, section: 'Geral', descricao: 'Como o saldo andou e o que vem pela frente' },
  { name: 'Resultado (DRE)', shortLabel: 'DRE', href: ROUTES.resultado, icon: PieChart, section: 'Geral', descricao: 'Quanto sobrou de lucro' },
  { name: 'Configurações', shortLabel: 'Config', href: ROUTES.configuracoes, icon: Settings, section: 'Sistema', sugestao: true, descricao: 'Perfil, bancos e seus dados' },
];
