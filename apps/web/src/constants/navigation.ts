import { House, ReceiptText, TrendingUp, PieChart, Settings, type LucideIcon } from 'lucide-react';

export const ROUTES = {
  visaoGeral: '/hoje',
  lancamento: '/movimentacoes',
  contas: '/contas',
  evolucaoSaldo: '/caixa',
  resultado: '/lucro',
  fluxoProjetado: '/caixa/projetado',
  configuracoes: '/configuracoes',
} as const;

export type Rota = (typeof ROUTES)[keyof typeof ROUTES];

export const ROTAS_ANTIGAS: Record<string, Rota> = {
  '/lancamento': ROUTES.lancamento,
  '/visao-geral': ROUTES.visaoGeral,
  '/central-ia': ROUTES.visaoGeral,
  '/resultado': ROUTES.resultado,
  '/evolucao-saldo': ROUTES.evolucaoSaldo,
  '/fluxo-projetado': ROUTES.fluxoProjetado,
};

export const rotaAtiva = (pathname: string, item: Pick<NavItem, 'href' | 'tambem'>) =>
  [item.href, ...(item.tambem ?? [])].some((href) => pathname === href || pathname.startsWith(`${href}/`));

export interface NavItem {
  name: string;
  shortLabel: string;
  href: Rota;
  icon: LucideIcon;
  section: 'Geral' | 'Sistema';
  sugestao?: boolean;
  descricao: string;
  tambem?: Rota[];
  emBreve?: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { name: 'Visão Geral', shortLabel: 'Geral', href: ROUTES.visaoGeral, icon: House, section: 'Geral', sugestao: true, descricao: 'Como está o caixa e o que fazer agora' },
  { name: 'Dinheiro', shortLabel: 'Dinheiro', href: ROUTES.evolucaoSaldo, tambem: [ROUTES.lancamento], icon: TrendingUp, section: 'Geral', sugestao: true, descricao: 'Como o saldo andou, o que vem e o extrato' },
  { name: 'Contas', shortLabel: 'Contas', href: ROUTES.contas, icon: ReceiptText, section: 'Geral', sugestao: true, descricao: 'Quem te deve e o que você deve' },
  { name: 'Lucro', shortLabel: 'Lucro', href: ROUTES.resultado, icon: PieChart, section: 'Geral', descricao: 'Quanto sobrou e o que mudou no mês' },
  { name: 'Configurações', shortLabel: 'Config', href: ROUTES.configuracoes, icon: Settings, section: 'Sistema', sugestao: true, descricao: 'Perfil, bancos e seus dados' },
];

/** No modo pessoal, "Lucro" vira "Evolução" */
export const nomeDaTela = (nome: string, pessoal: boolean) => (pessoal && nome === 'Lucro' ? 'Evolução' : nome);
