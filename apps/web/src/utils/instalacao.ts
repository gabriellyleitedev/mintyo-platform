interface PedidoDeInstalacao extends Event {
  prompt: () => Promise<void>;
}

let pedido: PedidoDeInstalacao | null = null;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((ouvinte) => ouvinte());

// O navegador dispara isto cedo, antes de qualquer tela montar
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  pedido = e as PedidoDeInstalacao;
  avisar();
});

export const assinarInstalacao = (ouvinte: () => void) => {
  ouvintes.add(ouvinte);
  return () => void ouvintes.delete(ouvinte);
};

export const podeInstalarDireto = () => pedido !== null;

export async function instalar(): Promise<void> {
  const atual = pedido;
  pedido = null;
  await atual?.prompt();
  avisar();
}

export const jaInstalada = () => window.matchMedia?.('(display-mode: standalone)').matches ?? false;

export const plataforma = (): 'ios' | 'android' | 'computador' => {
  const agente = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(agente) || (/Macintosh/.test(agente) && navigator.maxTouchPoints > 1)) return 'ios';
  return /Android/.test(agente) ? 'android' : 'computador';
};
