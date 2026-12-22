import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import GlowTopo from '@/components/ui/GlowTopo';
import EsfumadoInferior from '@/components/ui/EsfumadoInferior';
import { PageHeaderDesktop, PageHeaderMobile } from '@/components/layout/PageHeader';
import { useLancamentos } from '@/context/LancamentosContext';
import { dataLocalISO } from '@/domain/datas';
import { formatarCentavos } from '@/domain/dinheiro';
import { usePessoal } from '@/api/negocio';
import Contatos from '@/features/contas/Contatos';
import ListaContas, { EsqueletoLista } from '@/features/contas/ListaContas';
import { quadroDeContas } from '@/features/contas/conta';
import { containerVariants, itemVariants } from '@/utils/animations';

const ABAS = [
  { id: 'receber', rotulo: 'A receber', alvo: 'bills.receivable' },
  { id: 'pagar', rotulo: 'A pagar', alvo: 'bills.payable' },
  { id: 'clientes', rotulo: 'Clientes', alvo: 'bills.customers' },
  { id: 'fornecedores', rotulo: 'Fornecedores', alvo: 'bills.suppliers' },
] as const;
type Aba = (typeof ABAS)[number]['id'];

const mesmoNome = (a: string | undefined, b: string) => a?.trim().toLocaleLowerCase('pt-BR') === b.toLocaleLowerCase('pt-BR');

function Numero({ rotulo, valor, detalhe, tom, detalheAlerta = false }: { rotulo: string; valor: string; detalhe: string; tom: 'marca' | 'neutro' | 'alerta'; detalheAlerta?: boolean }) {
  const cor = tom === 'marca' ? 'text-marca' : tom === 'alerta' ? 'text-red-400' : 'text-fg';
  return (
    <motion.div variants={itemVariants} className="rounded-[18px] md:rounded-[22px] bg-card border border-line p-3 md:p-5 min-w-0 max-sm:last:col-span-2">
      <p className="text-[11px] md:text-xs text-fg-subtle truncate">{rotulo}</p>
      <p className={`mt-1 whitespace-nowrap text-lg max-[389px]:text-base md:text-2xl font-semibold tabular-nums ${cor}`}>{valor}</p>
      <p className={`mt-1 text-[11px] leading-snug md:text-xs ${detalheAlerta ? 'text-red-400' : 'text-fg-muted'}`}>{detalhe}</p>
    </motion.div>
  );
}

export default function Contas() {
  const pessoal = usePessoal();
  const abas = pessoal ? ABAS.filter((a) => a.id === 'receber' || a.id === 'pagar') : ABAS;
  const { lancamentos, carregando } = useLancamentos();
  const [params] = useSearchParams();
  const [aba, setAba] = useState<Aba>(() => ABAS.find((a) => a.id === params.get('aba'))?.id ?? 'receber');
  const abaVisivel: Aba = abas.some((a) => a.id === aba) ? aba : 'receber';
  const [contato, setContato] = useState<string | null>(null);
  const hoje = dataLocalISO();

  const quadro = useMemo(() => quadroDeContas(lancamentos, hoje), [lancamentos, hoje]);
  const doContato = useMemo(
    () => (contato ? quadroDeContas(lancamentos.filter((l) => mesmoNome(l.contato, contato)), hoje) : quadro),
    [contato, lancamentos, hoje, quadro],
  );

  const { receivable: receber, payable: pagar } = quadro;
  const sobra = receber.total - pagar.total;
  const clientes = quadro.contacts.filter((c) => c.receivable + c.received > 0);
  const fornecedores = quadro.contacts.filter((c) => c.payable + c.paid > 0);

  const escolherContato = (nome: string, cliente: boolean) => {
    setContato(nome);
    setAba(cliente ? 'receber' : 'pagar');
  };

  return (
    <div className="relative w-full">
      <GlowTopo />
      <PageHeaderMobile titulo="Contas" modulo="geral" />

      <motion.div className="relative w-full max-w-[1600px] mx-auto flex flex-col gap-5 pb-4 md:pb-0" initial="hidden" animate="visible" variants={containerVariants}>
        <PageHeaderDesktop titulo="Contas" subtitulo="O que falta receber e pagar, e de quem" modulo="geral" variants={itemVariants} subir />

        <div data-tour="contas" className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
          <Numero
            rotulo="A receber"
            valor={formatarCentavos(receber.total)}
            detalhe={receber.overdue.total ? `${formatarCentavos(receber.overdue.total)} atrasado` : 'Nada atrasado'}
            tom="marca"
            detalheAlerta={receber.overdue.total > 0}
          />
          <Numero
            rotulo="A pagar"
            valor={formatarCentavos(pagar.total)}
            detalhe={pagar.overdue.total ? `${formatarCentavos(pagar.overdue.total)} atrasado` : 'Nada atrasado'}
            tom="neutro"
            detalheAlerta={pagar.overdue.total > 0}
          />
          <Numero
            rotulo="Diferença prevista"
            valor={`${sobra >= 0 ? '+' : '−'}${formatarCentavos(Math.abs(sobra))}`}
            detalhe={sobra >= 0 ? 'sobra depois de tudo' : 'falta depois de tudo'}
            tom={sobra >= 0 ? 'neutro' : 'alerta'}
          />
        </div>

        <motion.div variants={itemVariants} className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Contas" className="flex gap-0.5 sm:gap-1 rounded-full bg-fg/[0.04] border border-line p-1 overflow-x-auto no-scrollbar max-w-full">
            {abas.map((a) => (
              <button
                key={a.id}
                type="button"
                role="tab"
                aria-selected={abaVisivel === a.id}
                data-assistente={a.alvo}
                onClick={() => {
                  setAba(a.id);
                  if (a.id === 'clientes' || a.id === 'fornecedores') setContato(null);
                }}
                className={`h-9 sm:h-8 px-3 sm:px-3.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                  abaVisivel === a.id ? 'bg-fg text-surface' : 'text-fg-muted hover:text-fg'
                }`}
              >
                {a.rotulo}
                {a.id === 'receber' && receber.overdue.items.length > 0 && <span className="ml-1.5 text-red-400">•</span>}
                {a.id === 'pagar' && pagar.overdue.items.length > 0 && <span className="ml-1.5 text-red-400">•</span>}
              </button>
            ))}
          </div>
          {contato && (abaVisivel === 'receber' || abaVisivel === 'pagar') && (
            <button
              type="button"
              onClick={() => setContato(null)}
              className="h-8 pl-3 pr-2 rounded-full border border-line text-xs text-fg inline-flex items-center gap-1.5 hover:bg-fg/[0.05]"
              aria-label={`Tirar o filtro de ${contato}`}
            >
              {contato} <X size={13} />
            </button>
          )}
        </motion.div>

        <motion.div variants={itemVariants} key={`${abaVisivel}-${contato ?? ''}`}>
          {carregando && (abaVisivel === 'receber' || abaVisivel === 'pagar') && <EsqueletoLista />}
          {!carregando && abaVisivel === 'receber' && (
            <ListaContas lado={doContato.receivable} hoje={hoje} vazio={contato ? `Nada a receber de ${contato}.` : 'Nada a receber agora. Tudo em dia.'} />
          )}
          {!carregando && abaVisivel === 'pagar' && (
            <ListaContas lado={doContato.payable} hoje={hoje} vazio={contato ? `Nada a pagar para ${contato}.` : 'Nenhuma conta a pagar. Tudo em dia.'} />
          )}
          {abaVisivel === 'clientes' && <Contatos lista={clientes} clientes aoEscolher={(n) => escolherContato(n, true)} />}
          {abaVisivel === 'fornecedores' && <Contatos lista={fornecedores} clientes={false} aoEscolher={(n) => escolherContato(n, false)} />}
        </motion.div>
        <EsfumadoInferior />
      </motion.div>
    </div>
  );
}
