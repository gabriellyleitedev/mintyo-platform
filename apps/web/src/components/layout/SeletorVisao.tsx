import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, ChevronDown } from 'lucide-react';
import { negocioKey, salvarNegocio, useNegocio, type Uso } from '@/api/negocio';
import { useVisao } from '@/context/visao';
import { demoAtiva } from '@/demo/demo';
import toast from 'react-hot-toast';

const USOS: { valor: Uso; rotulo: string }[] = [
  { valor: 'PERSONAL', rotulo: 'Pessoal' },
  { valor: 'BUSINESS', rotulo: 'Empresa' },
];

const chip = (ativo: boolean) =>
  `shrink-0 h-8 px-3 rounded-full text-xs font-medium transition cursor-pointer ${ativo ? 'bg-fg text-surface' : 'text-fg-muted hover:text-fg hover:bg-fg/[0.06]'}`;

const GRUPO = 'flex items-center gap-0.5 p-1 rounded-full bg-fg/[0.05] border border-line';

function EscolherContas() {
  const { contas, ids, alternar, verTudo } = useVisao();
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => !raiz.current?.contains(e.target as Node) && setAberto(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', fora);
      document.removeEventListener('keydown', esc);
    };
  }, [aberto]);

  const rotulo = ids.length === 0 ? 'Tudo' : ids.length === 1 ? (contas.find((c) => c.id === ids[0])?.name ?? 'Tudo') : `${ids.length} contas`;
  const item = 'w-full flex items-center gap-2 h-10 px-3 rounded-xl text-sm text-left transition cursor-pointer hover:bg-fg/[0.06]';

  return (
    <div ref={raiz} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
        className={`${GRUPO} h-10 pl-4 pr-3 gap-1.5 text-xs font-medium text-fg cursor-pointer max-w-[9.5rem]`}
      >
        <span className="truncate">{rotulo}</span>
        <ChevronDown size={14} className={`shrink-0 text-fg-muted transition-transform ${aberto ? 'rotate-180' : ''}`} />
      </button>
      {aberto && (
        <div role="group" aria-label="Contas na tela" className="absolute right-0 top-full mt-2 z-[60] w-56 max-w-[calc(100vw-1.5rem)] rounded-2xl vidro p-1.5">
          <button type="button" onClick={verTudo} className={`${item} ${ids.length === 0 ? 'text-fg' : 'text-fg-muted'}`}>
            <span className="flex-1">Tudo</span>
            {ids.length === 0 && <Check size={15} className="text-marca" />}
          </button>
          {contas.map((c) => (
            <button key={c.id} type="button" aria-pressed={ids.includes(c.id)} onClick={() => alternar(c.id)} className={`${item} ${ids.includes(c.id) ? 'text-fg' : 'text-fg-muted'}`}>
              <span className="flex-1 truncate">{c.name}</span>
              {ids.includes(c.id) && <Check size={15} className="text-marca" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ContasEmChips({ quebrar = false }: { quebrar?: boolean }) {
  const { contas, ids, alternar, verTudo } = useVisao();
  return (
    <div role="group" aria-label="Contas na tela" className={quebrar ? 'flex flex-wrap gap-1.5' : `${GRUPO} min-w-0 overflow-x-auto [scrollbar-width:none]`}>
      <button type="button" aria-pressed={ids.length === 0} onClick={verTudo} className={chip(ids.length === 0)}>Tudo</button>
      {contas.map((c) => (
        <button key={c.id} type="button" aria-pressed={ids.includes(c.id)} onClick={() => alternar(c.id)} className={`${chip(ids.includes(c.id))} whitespace-nowrap`}>
          {c.name}
        </button>
      ))}
    </div>
  );
}

export default function SeletorVisao({ noMenu = false }: { noMenu?: boolean }) {
  const queryClient = useQueryClient();
  const { data: negocio } = useNegocio();
  const { contas } = useVisao();
  const uso = negocio?.usage ?? 'BUSINESS';

  const trocarUso = (novo: Uso) => {
    if (novo === uso) return;
    if (demoAtiva()) return void toast('Na demonstração só o modo Empresa está disponível.');
    void salvarNegocio({ usage: novo }).then(() => queryClient.invalidateQueries({ queryKey: negocioKey }));
  };

  const alternarUso = (
    <div role="group" aria-label="Usar a Mintyo para" className={`${GRUPO} shrink-0`}>
      {USOS.map((u) => (
        <button key={u.valor} type="button" aria-pressed={uso === u.valor} onClick={() => trocarUso(u.valor)} className={chip(uso === u.valor)}>
          {u.rotulo}
        </button>
      ))}
    </div>
  );

  if (noMenu) {
    return (
      <div className="flex flex-col gap-3 px-3 py-2">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-fg-muted">Usar para</span>
          {alternarUso}
        </div>
        {contas.length > 1 && (
          <div className="flex flex-col gap-2">
            <span className="text-sm text-fg-muted">Contas na tela</span>
            <ContasEmChips quebrar />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="hidden md:flex items-center gap-2 min-w-0">
      {alternarUso}
      {contas.length > 1 && (
        <>
          <div className="min-w-0 hidden xl:block"><ContasEmChips /></div>
          <div className="xl:hidden"><EscolherContas /></div>
        </>
      )}
    </div>
  );
}
