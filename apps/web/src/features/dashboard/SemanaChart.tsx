import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { ROUTES } from "@/constants/navigation";
import { formatarCentavos } from "@/domain/dinheiro";
import { useMenosMovimento } from "@/utils/useCelular";
import type { ResumoFinanceiro } from "./useResumoFinanceiro";

type Semana = ResumoFinanceiro["semana"]["atual"];
type Dia = Semana["dias"][number];
type Qual = "atual" | "anterior";

const DIAS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
const DIAS_EXTENSO = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
/** Metade da cápsula que a barra pode ocupar (o resto é respiro nas pontas) */
const ALCANCE = 46;

/** "2026-11-16" + "2026-11-22" -> "16 a 22 de nov" */
function periodo(inicio: string, fim: string) {
  const [, mi, di] = inicio.split("-").map(Number);
  const [, mf, df] = fim.split("-").map(Number);
  return mi === mf ? `${di} a ${df} de ${MESES[mf - 1]}` : `${di} de ${MESES[mi - 1]} a ${df} de ${MESES[mf - 1]}`;
}

const comSinal = (centavos: number) => `${centavos >= 0 ? "+" : "−"}${formatarCentavos(Math.abs(centavos))}`;
/** 7.200,00 -> "+7,2 mil"; abaixo de mil mostra o valor inteiro */
function compacto(centavos: number) {
  const reais = Math.abs(centavos) / 100;
  const texto = reais >= 1000
    ? `${(reais / 1000).toLocaleString("pt-BR", { maximumFractionDigits: reais >= 10000 ? 0 : 1 })} mil`
    : reais.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
  return `${centavos >= 0 ? "+" : "−"}${texto}`;
}
const semMovimento =(s: Semana) => s.entrou === 0 && s.saiu === 0 && s.aReceber === 0 && s.aPagar === 0;

function Total({ rotulo, valor, cor = "text-fg" }: { rotulo: string; valor: string; cor?: string }) {
  return (
    <p className="text-[11px] text-fg-subtle whitespace-nowrap">
      {rotulo} <span className={`ml-1 text-[15px] font-semibold tabular-nums ${cor}`}>{valor}</span>
    </p>
  );
}

/** Um dia: cápsula com a linha do meio; entrou sobe em verde, saiu desce em grafite, previsto continua tracejado */
function Capsula({ d, i, maior, hoje, ativo, calmo, aoEscolher }: {
  d: Dia; i: number; maior: number; hoje: boolean; ativo: boolean; calmo: boolean; aoEscolher: () => void;
}) {
  const altura = (v: number) => (v > 0 ? Math.max((v / maior) * ALCANCE, 3) : 0);
  const mola = calmo ? { duration: 0 } : { type: "spring" as const, stiffness: 140, damping: 18, delay: i * 0.05 };
  const sobe = altura(d.entrou);
  const desce = altura(d.saiu);
  const saldo = d.entrou - d.saiu;

  return (
    <button
      type="button"
      onClick={aoEscolher}
      onMouseEnter={aoEscolher}
      onFocus={aoEscolher}
      aria-pressed={ativo}
      aria-label={`${DIAS_EXTENSO[i]}: entrou ${formatarCentavos(d.entrou)}, saiu ${formatarCentavos(d.saiu)}`}
      className="h-full flex flex-col items-center justify-center gap-2 group outline-none"
    >
      <div
        className={`relative w-full max-w-[60px] flex-1 max-h-[320px] rounded-full transition-colors duration-300 ${
          ativo ? "bg-fg/[0.08] ring-1 ring-[#8ccf1d]/40" : "bg-fg/[0.04] group-hover:bg-fg/[0.07]"
        }`}
      >
        <span aria-hidden="true" className="absolute inset-x-1.5 top-1/2 h-px bg-fg/15" />

        {/* Previsto: tracejado depois do que já aconteceu */}
        {d.aReceber > 0 && (
          <span
            aria-hidden="true"
            className="absolute inset-x-[5px] rounded-full border border-dashed border-[#8ccf1d]/70"
            style={{ bottom: `calc(50% + ${sobe}%)`, height: `${altura(d.aReceber)}%` }}
          />
        )}
        {d.aPagar > 0 && (
          <span
            aria-hidden="true"
            className="absolute inset-x-[5px] rounded-full border border-dashed border-fg/40"
            style={{ top: `calc(50% + ${desce}%)`, height: `${altura(d.aPagar)}%` }}
          />
        )}

        {sobe > 0 && (
          <motion.span
            aria-hidden="true"
            className="absolute inset-x-[5px] bottom-1/2 rounded-full origin-bottom bg-gradient-to-t from-[#6fae0f] to-[#b5ec4a] shadow-[0_0_14px_rgba(140,207,29,0.45)]"
            style={{ height: `${sobe}%` }}
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={mola}
          />
        )}
        {desce > 0 && (
          <motion.span
            aria-hidden="true"
            className="absolute inset-x-[5px] top-1/2 rounded-full origin-top bg-gradient-to-b from-fg/45 to-fg/20"
            style={{ height: `${desce}%` }}
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={mola}
          />
        )}
      </div>
      <span className={`relative text-[11px] ${ativo || hoje ? "text-fg font-semibold" : "text-fg-subtle"}`}>
        {DIAS[i]}
        {hoje && <span aria-hidden="true" className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-[#8ccf1d]" />}
      </span>
      <span aria-hidden="true" className={`-mt-1.5 text-[11px] tabular-nums ${saldo > 0 ? "text-marca" : saldo < 0 ? "text-fg-muted" : "text-fg-subtle/60"}`}>
        {saldo === 0 ? "—" : compacto(saldo)}
      </span>
    </button>
  );
}

// Sua semana: o fluxo de cada dia, de segunda a domingo; entradas sobem, saídas descem e o previsto vem tracejado
export default function SemanaChart({ semana, hoje, className = "" }: { semana: ResumoFinanceiro["semana"]; hoje: string; className?: string }) {
  // Semana que mal começou e está vazia (ex.: segunda cedo): abre na passada, que tem o que mostrar
  const [qual, setQual] = useState<Qual>(() => (semMovimento(semana.atual) ? "anterior" : "atual"));
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const calmo = useMenosMovimento();
  const s: Semana = semana[qual];
  // A mesma escala para cima e para baixo: o tamanho compara entradas com saídas
  const maior = Math.max(1, ...s.dias.flatMap((d) => [d.entrou + d.aReceber, d.saiu + d.aPagar]));
  const dia = escolhido === null ? null : s.dias[escolhido];

  const trocar = (q: Qual) => {
    setQual(q);
    setEscolhido(null);
  };

  return (
    <div className={`w-full h-[340px] rounded-[22px] bg-card border border-line flex flex-col overflow-hidden ${className}`}>
      {/* Em tela estreita os botões descem para baixo do título */}
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-5 pt-4">
        <div className="min-w-0 flex-1 basis-[180px]">
          <h2 className="text-[15px] font-medium text-fg">Sua semana</h2>
          <p className="text-xs text-fg-subtle mt-0.5 truncate" aria-live="polite">
            {dia
              ? `${DIAS_EXTENSO[escolhido!]} · entrou ${formatarCentavos(dia.entrou)} · saiu ${formatarCentavos(dia.saiu)}${dia.aReceber + dia.aPagar > 0 ? ` · previsto ${comSinal(dia.aReceber - dia.aPagar)}` : ""}`
              : periodo(s.inicio, s.fim)}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div role="radiogroup" aria-label="Semana" className="flex gap-1">
            {(["atual", "anterior"] as const).map((q) => (
              <button
                key={q}
                type="button"
                role="radio"
                aria-checked={qual === q}
                onClick={() => trocar(q)}
                className={`h-7 px-3 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  qual === q ? "bg-fg/10 text-fg border border-line" : "text-fg-subtle hover:text-fg-muted border border-transparent"
                }`}
              >
                {q === "atual" ? "Esta semana" : "Passada"}
              </button>
            ))}
          </div>
          <Link
            to={ROUTES.lancamento}
            aria-label="Novo lançamento"
            className="hidden sm:flex w-8 h-8 rounded-full border border-line bg-fg/[0.03] text-fg-muted hover:text-marca hover:border-[#8ccf1d]/50 items-center justify-center transition"
          >
            <Plus size={15} />
          </Link>
        </div>
      </div>

      <div className="px-5 mt-2.5 flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <Total rotulo="Entrou" valor={formatarCentavos(s.entrou)} cor="text-marca" />
        <Total rotulo="Saiu" valor={formatarCentavos(s.saiu)} />
        <Total rotulo="Sobrou" valor={comSinal(s.sobrou)} cor={s.sobrou < 0 ? "text-red-400" : "text-fg"} />
      </div>

      <div className="relative flex-1 min-h-[120px] px-5 pt-3 pb-3" onMouseLeave={() => setEscolhido(null)}>
        {semMovimento(s) && (
          <p className="absolute z-10 left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-card border border-line px-3.5 py-1.5 text-xs text-fg-muted pointer-events-none">
            Nada entrou nem saiu nesta semana
          </p>
        )}
        <div className="h-full grid grid-cols-7 gap-2 md:gap-4">
          {s.dias.map((d, i) => (
            <Capsula
              key={`${qual}-${d.data}`}
              d={d}
              i={i}
              maior={maior}
              hoje={d.data === hoje}
              ativo={escolhido === i}
              calmo={calmo}
              aoEscolher={() => setEscolhido(i)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
