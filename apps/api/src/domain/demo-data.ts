import { addDays, type IsoDate } from './dates.js';

export interface ItemExemplo {
  id: string;
  type: 'INCOME' | 'EXPENSE' | 'INVESTMENT';
  status: 'COMPLETED' | 'PENDING';
  amountCents: number;
  date: IsoDate;
  paymentMethod: 'PIX' | 'DEBIT' | 'CREDIT' | 'CASH';
  accountName: string;
  accountKind: 'BANK';
  categoryName: string;
  contactName?: string;
  description?: string;
  origin?: 'MANUAL' | 'ASSISTANT';
}

/** Os lançamentos fictícios da demonstração, sempre os mesmos */
export function exemplos(hoje: IsoDate, novoId: (agora: number) => string): ItemExemplo[] {
  let s = 42;
  const sorteio = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const entre = (min: number, max: number) => Math.floor(min + sorteio() * (max - min + 1));
  const um = <T,>(lista: readonly T[]) => lista[Math.floor(sorteio() * lista.length)];

  const itens: ItemExemplo[] = [];
  const base = Date.now() - 1_000_000;
  const por = (type: ItemExemplo['type'], date: IsoDate, reais: number, categoryName: string, extra: Partial<ItemExemplo> = {}) =>
    itens.push({
      id: novoId(base + itens.length), type, date, amountCents: Math.round(reais * 100), categoryName,
      status: date <= hoje ? 'COMPLETED' : 'PENDING', paymentMethod: 'PIX', accountName: um(['Nubank PJ', 'Itaú']), accountKind: 'BANK', ...extra,
    });

  const CLIENTES = ['Clínica Sorriso', 'Loja Bela Vista', 'Studio Arte', 'Escola Aprender', 'Padaria Pão Quente'];
  const FORNECEDORES = ['Gráfica Sol', 'Distribuidora Norte'];
  const cliente = () => CLIENTES[itens.length % CLIENTES.length];

  const [ano, mes] = hoje.split('-').map(Number);
  for (let atras = 5; atras >= 0; atras--) {
    const inicio = new Date(Date.UTC(ano, mes - 1 - atras, 1)).toISOString().slice(0, 10);
    const dias = new Date(Date.UTC(ano, mes - atras, 0)).getUTCDate();
    const dia = (n: number) => addDays(inicio, Math.min(n, dias) - 1);

    for (let i = 0, n = entre(9, 12); i < n; i++) {
      por('INCOME', dia(entre(1, dias)), entre(3000, 18000), um(['Contratos mensais', 'Projetos', 'Consultoria']), { paymentMethod: um(['PIX', 'PIX', 'CREDIT'] as const), contactName: cliente() });
    }
    por('EXPENSE', dia(5), 38400, 'Folha de pagamento');
    por('EXPENSE', dia(5), 15000, 'Pró-labore');
    por('EXPENSE', dia(5), 6500, 'Aluguel', { contactName: 'Imobiliária Centro' });
    por('EXPENSE', dia(10), 1890, 'Softwares');
    por('EXPENSE', dia(20), 6200, 'Simples Nacional');
    for (let i = 0, n = entre(3, 6); i < n; i++) {
      por('EXPENSE', dia(entre(1, dias)), entre(500, 6000), um(['Fornecedores', 'Ferramentas', 'Marketing']), { paymentMethod: um(['PIX', 'DEBIT'] as const), contactName: FORNECEDORES[itens.length % 2] });
    }
    por('INVESTMENT', dia(15), 5000, 'Reserva', { accountName: 'Nubank PJ' });
  }

  por('EXPENSE', addDays(hoje, -3), 2865, 'Fornecedores', { status: 'PENDING', contactName: 'Gráfica Sol', description: 'Cartões e folders' });
  por('EXPENSE', hoje, 1200, 'Ferramentas', { status: 'PENDING' });
  por('EXPENSE', addDays(hoje, -8), 1240, 'Fornecedores', { contactName: 'Distribuidora Norte' });
  por('EXPENSE', addDays(hoje, -6), 1240, 'Fornecedores', { contactName: 'Distribuidora Norte' });
  por('INCOME', addDays(hoje, 3), 12500, 'Projetos', { contactName: 'Studio Arte', description: 'Site novo' });
  por('INCOME', addDays(hoje, -5), 7200, 'Consultoria', { status: 'PENDING', contactName: 'Clínica Sorriso' });
  por('INCOME', addDays(hoje, 12), 4300, 'Contratos mensais', { contactName: 'Escola Aprender' });
  por('EXPENSE', addDays(hoje, 9), 1450, 'Fornecedores', { contactName: 'Distribuidora Norte' });

  por('EXPENSE', addDays(hoje, -2), 640, 'Energia', { origin: 'ASSISTANT' });
  por('EXPENSE', addDays(hoje, -4), 9000, 'Marketing', { origin: 'ASSISTANT' });
  por('INCOME', addDays(hoje, -6), 4800, 'Projetos', { origin: 'ASSISTANT' });
  return itens;
}
