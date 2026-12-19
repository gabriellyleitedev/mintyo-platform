import { useState, useSyncExternalStore } from 'react';
import { Download } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { assinarInstalacao, instalar, jaInstalada, podeInstalarDireto, plataforma } from '@/utils/instalacao';

const PASSOS = {
  ios: ['No Safari, toque em Compartilhar (o quadrado com a seta).', 'Escolha "Adicionar à Tela de Início" e toque em Adicionar.'],
  android: ['No Chrome, toque no menu ⋮.', 'Escolha "Instalar app" ou "Adicionar à tela inicial".'],
  computador: ['No Chrome ou Edge, clique no ícone de instalar na barra de endereço.', 'Depois, clique com o botão direito no ícone da barra de tarefas para fixar.'],
};

export default function BotaoInstalar({ className }: { className: string }) {
  const [ajuda, setAjuda] = useState(false);
  const direto = useSyncExternalStore(assinarInstalacao, podeInstalarDireto);
  if (jaInstalada()) return null;

  return (
    <>
      <button type="button" onClick={() => (direto ? void instalar() : setAjuda(true))} className={className}>
        <Download size={15} /> Instalar a Mintyo
      </button>
      <Modal aberto={ajuda} aoFechar={() => setAjuda(false)} rotulo="Instalar a Mintyo">
        <div className="rounded-[22px] border border-line bg-surface p-5 text-left text-fg">
          <h2 className="text-base font-medium">Instalar a Mintyo</h2>
          <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-sm text-fg-muted">
            {PASSOS[plataforma()].map((passo) => <li key={passo}>{passo}</li>)}
          </ol>
          <button type="button" onClick={() => setAjuda(false)} className="mt-5 h-11 w-full cursor-pointer rounded-full bg-[#8ccf1d] text-sm font-semibold text-black">Entendi</button>
        </div>
      </Modal>
    </>
  );
}
