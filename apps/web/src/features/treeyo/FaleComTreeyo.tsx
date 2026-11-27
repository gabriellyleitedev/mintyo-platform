import { Mic } from 'lucide-react';
import { useAssistente } from '@/features/assistente/AssistenteContext';

/**
 * Botão "Fale com a Treeyo" (verde com o microfone ao lado): liga o Assistente por voz.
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
        className="bg-gradient-to-r from-[#1fba11] to-[#158f0d] rounded-l-2xl w-36 h-12 text-white text-sm font-medium shadow-[0_0_25px_rgba(31,186,17,0.4)] transition-all duration-300 group-hover:shadow-[0_0_40px_rgba(31,186,17,0.7)] shrink-0"
      >
        {ativo ? 'Desligar' : 'Fale com a Treeyo'}
      </button>
      <button
        type="button"
        onClick={ativarVoz}
        aria-pressed={ativo}
        aria-label={ativo ? 'Desligar o Assistente' : 'Falar com a Treeyo por voz'}
        className={`w-12 h-12 rounded-r-2xl flex items-center justify-center border-l border-line shrink-0 transition-colors ${ativo ? 'bg-[#1fba11] shadow-[0_0_34px_rgba(31,186,17,1)]' : 'bg-[#0f1f12] shadow-[0_0_20px_rgba(31,186,17,0.8)] animate-pulse'}`}
      >
        <Mic className={`w-5 h-5 ${ativo ? 'text-white' : 'text-marca'}`} />
      </button>
    </div>
  );
}
