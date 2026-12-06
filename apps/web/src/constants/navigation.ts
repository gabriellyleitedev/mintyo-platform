import { House, ReceiptText, TrendingUp, PieChart, Settings, type LucideIcon } from 'lucide-react';

// Fonte única das rotas do app
export const ROUTES = {
  // Visão Geral: o veredito do caixa, o dinheiro recuperado e o que fazer agora
  visaoGeral: '/hoje',
  lancamento: '/movimentacoes',
  contas: '/contas',
  // Caixa: a evolução do saldo e o fluxo projetado, em abas
  evolucaoSaldo: '/caixa',
  resultado: '/lucro',
  fluxoProjetado: '/caixa/projetado',
  configuracoes: '/configuracoes',
} as const;

export type Rota = (typeof ROUTES)[keyof typeof ROUTES];

/** Endereços antigos que ainda podem estar salvos ou em links */
export const ROTAS_ANTIGAS: Record<string, Rota> = {
  '/lancamento': ROUTES.lancamento,
  '/visao-geral': ROUTES.visaoGeral,
  '/central-ia': ROUTES.visaoGeral,
  '/resultado': ROUTES.resultado,
  '/evolucao-saldo': ROUTES.evolucaoSaldo,
  '/fluxo-projetado': ROUTES.fluxoProjetado,
};

/** O item do menu fica aceso também nas telas de dentro dele (/caixa/projetado e o extrato acendem Dinheiro) */
export const rotaAtiva = (pathname: string, item: Pick<NavItem, 'href' | 'tambem'>) =>
  [item.href, ...(item.tambem ?? [])].some((href) => pathname === href || pathname.startsWith(`${href}/`));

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
  /** Outras telas que acendem este item (as abas de dentro dele) */
  tambem?: Rota[];
  /** Tela ainda não construída */
  emBreve?: boolean;
}

// "Relatório de Movimentação" foi removido
export const NAV_ITEMS: readonly NavItem[] = [
  { name: 'Visão Geral', shortLabel: 'Geral', href: ROUTES.visaoGeral, icon: House, section: 'Geral', sugestao: true, descricao: 'Como está o caixa e o que fazer agora' },
  { name: 'Dinheiro', shortLabel: 'Dinheiro', href: ROUTES.evolucaoSaldo, tambem: [ROUTES.lancamento], icon: TrendingUp, section: 'Geral', sugestao: true, descricao: 'Como o saldo andou, o que vem e o extrato' },
  { name: 'Contas', shortLabel: 'Contas', href: ROUTES.contas, icon: ReceiptText, section: 'Geral', sugestao: true, descricao: 'Quem te deve e o que você deve' },
  { name: 'Lucro', shortLabel: 'Lucro', href: ROUTES.resultado, icon: PieChart, section: 'Geral', descricao: 'Quanto sobrou e o que mudou no mês' },
  { name: 'Configurações', shortLabel: 'Config', href: ROUTES.configuracoes, icon: Settings, section: 'Sistema', sugestao: true, descricao: 'Perfil, bancos e seus dados' },
];
