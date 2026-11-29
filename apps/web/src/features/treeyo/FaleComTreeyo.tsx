import { Mic } from 'lucide-react';
import { useAssistente } from '@/features/assistente/AssistenteContext';

/**
 * Botão "Fale com a Mintyo" (verde com o microfone ao lado): liga o Assistente por voz.
 * Tocar de novo desliga. A conversa por texto fica só no campo da Smart IA, na Visão Geral.
 */
export function BotaoTreeyo({ className = '' }: { className?: string }) {
  const { modo, ativarVoz } = useAssistente();
  const ativo = modo !== 'parado';
  return (
    <div className={`flex items-center group shrink-0 ${className}`}>
      <button
        type="button"
        onClick={ativarVoz}
        aria-pressed={ativo}
        className="bg-[#8ccf1d] hover:bg-[#9bdb2c] rounded-l-2xl w-36 h-12 text-[#10200a] text-sm font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] transition-colors duration-300 shrink-0"
      >
        {ativo ? 'Desligar' : 'Fale com a Mintyo'}
      </button>
      <button
        type="button"
        onClick={ativarVoz}
        aria-pressed={ativo}
        aria-label={ativo ? 'Desligar o Assistente' : 'Falar com a Mintyo por voz'}
        className={`w-12 h-12 rounded-r-2xl flex items-center justify-center border-l border-line shrink-0 transition-colors ${ativo ? 'bg-[#8ccf1d] shadow-[0_0_18px_rgba(140,207,29,0.55)]' : 'bg-fg/[0.06] hover:bg-fg/[0.1]'}`}
      >
        <Mic className={`w-5 h-5 ${ativo ? 'text-[#10200a]' : 'text-marca'}`} />
      </button>
    </div>
  );
}
