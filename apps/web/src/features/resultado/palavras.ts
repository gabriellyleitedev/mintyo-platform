export interface Palavras {
  tela: string;
  vazio: string;
  cartao: (sobrou: boolean) => string;
  margem: (sobrou: boolean, porCem: string) => string;
  entrou: string;
  saiu: string;
  saldoDoMes: (sobrou: boolean) => string;
  investimentoFora: string;
}

const EMPRESA: Palavras = {
  tela: 'Lucro',
  vazio: 'Seu lucro aparece aqui',
  cartao: (sobrou) => (sobrou ? 'Lucro do mês' : 'Prejuízo do mês'),
  margem: (sobrou, porCem) => `De cada R$ 100 que entram, ${sobrou ? `sobram R$ ${porCem}` : 'nada sobra'}`,
  entrou: 'Receitas',
  saiu: 'Gastos',
  saldoDoMes: (sobrou) => (sobrou ? 'Sobrou' : 'Faltou'),
  investimentoFora: 'Investimento não é despesa, por isso fica fora do lucro.',
};

/** Para quem usa a Mintyo no CPF: evolução, e não lucro ou prejuízo */
const PESSOAL: Palavras = {
  tela: 'Evolução',
  vazio: 'Sua evolução aparece aqui',
  cartao: () => 'Sua evolução no mês',
  margem: (sobrou, porCem) => (sobrou ? `De cada R$ 100 que entram, R$ ${porCem} ficam com você` : 'Neste mês saiu mais do que entrou'),
  entrou: 'O que entrou',
  saiu: 'O que saiu',
  saldoDoMes: (sobrou) => (sobrou ? 'Você subiu' : 'Você recuou'),
  investimentoFora: 'Investir não é gasto, por isso fica fora dessa conta.',
};

export const palavrasDoResultado = (pessoal: boolean): Palavras => (pessoal ? PESSOAL : EMPRESA);
