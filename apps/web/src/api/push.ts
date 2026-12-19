import { api } from './client';

export const temNotificacao = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const chaveEmBytes = (chave: string) =>
  Uint8Array.from(atob(chave.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

const inscricao = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null;

export const notificacaoLigada = async () => temNotificacao() && Notification.permission === 'granted' && (await inscricao()) !== null;

export async function ligarNotificacao(): Promise<'ligada' | 'negada' | 'indisponivel'> {
  const { key } = await api<{ key: string | null }>('/push/key');
  if (!key) return 'indisponivel';
  if ((await Notification.requestPermission()) !== 'granted') return 'negada';
  await navigator.serviceWorker.register('/sw.js');
  const registro = await navigator.serviceWorker.ready;
  const nova = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveEmBytes(key) });
  const { endpoint, keys } = nova.toJSON();
  await api<void>('/push/subscribe', { method: 'POST', body: { endpoint, keys } });
  return 'ligada';
}

export async function desligarNotificacao(): Promise<void> {
  if (!temNotificacao()) return;
  const atual = await inscricao();
  if (!atual) return;
  await api<void>('/push/unsubscribe', { method: 'POST', body: { endpoint: atual.endpoint } });
  await atual.unsubscribe();
}
