import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { AssistantService } from '../assistant/assistant.service.js';
import { readMessages, Transcriber, validSignature, WhatsappApi } from './whatsapp.api.js';
import { parsePhoneBook, WhatsappService } from './whatsapp.service.js';

const evento = (...messages: object[]) => ({ entry: [{ changes: [{ value: { messages } }] }] });
const texto = (id: string, body: string, from = '5511999990000') => ({ id, from, type: 'text', text: { body } });

class FakeApi extends WhatsappApi {
  sent: { to: string; text: string }[] = [];
  send(to: string, text: string) { this.sent.push({ to, text }); return Promise.resolve(); }
  markRead() { return Promise.resolve(); }
  downloadAudio() { return Promise.resolve({ data: Buffer.from('x'), mimeType: 'audio/ogg' }); }
}
class FakeTranscriber extends Transcriber {
  constructor(private readonly said: string) { super(); }
  transcribe() { return Promise.resolve(this.said); }
}

function montar(said = 'como estamos hoje', actions: unknown[] = []) {
  const chat = vi.fn().mockResolvedValue({ reply: 'Tudo bem, Gabi. O caixa está bem.', actions });
  const api = new FakeApi();
  const service = new WhatsappService({ chat } as unknown as AssistantService, api, new FakeTranscriber(said), parsePhoneBook('+55 11 99999-0000=u1'));
  return { chat, api, service };
}

describe('readMessages', () => {
  it('separa texto, áudio e o resto', () => {
    const lidas = readMessages(evento(texto('a', 'oi Mint'), { id: 'b', from: '1', type: 'audio', audio: { id: 'm1' } }, { id: 'c', from: '1', type: 'image' }));
    expect(lidas.map((m) => [m.id, m.kind])).toEqual([['a', 'text'], ['b', 'audio'], ['c', 'other']]);
  });

  it('aviso de status (sem mensagens) não vira nada', () => {
    expect(readMessages({ entry: [{ changes: [{ value: { statuses: [{}] } }] }] })).toEqual([]);
    expect(readMessages(null)).toEqual([]);
  });
});

describe('validSignature', () => {
  const raw = Buffer.from('{"a":1}');
  const assinar = (segredo: string) => `sha256=${createHmac('sha256', segredo).update(raw).digest('hex')}`;

  it('só aceita a assinatura feita com o segredo do app', () => {
    expect(validSignature(raw, assinar('segredo-do-app-123'), 'segredo-do-app-123')).toBe(true);
    expect(validSignature(raw, assinar('outro-segredo-123456'), 'segredo-do-app-123')).toBe(false);
    expect(validSignature(raw, undefined, 'segredo-do-app-123')).toBe(false);
    expect(validSignature(undefined, assinar('segredo-do-app-123'), 'segredo-do-app-123')).toBe(false);
  });
});

describe('WhatsappService', () => {
  it('responde a quem está na lista, com o telefone em qualquer formato', async () => {
    const { chat, api, service } = montar();
    await service.handle(evento(texto('1', 'oi Mint, como estamos hoje?')));
    expect(chat).toHaveBeenCalledWith('u1', [{ role: 'user', text: 'oi Mint, como estamos hoje?' }]);
    expect(api.sent).toEqual([{ to: '5511999990000', text: 'Tudo bem, Gabi. O caixa está bem.' }]);
  });

  it('número fora da lista não recebe resposta nem gasta IA', async () => {
    const { chat, api, service } = montar();
    await service.handle(evento(texto('1', 'oi', '5511000000000')));
    expect(chat).not.toHaveBeenCalled();
    expect(api.sent).toEqual([]);
  });

  it('a mesma mensagem entregue duas vezes é respondida uma só', async () => {
    const { chat, service } = montar();
    await service.handle(evento(texto('1', 'oi')));
    await service.handle(evento(texto('1', 'oi')));
    expect(chat).toHaveBeenCalledTimes(1);
  });

  it('lembra da conversa na mensagem seguinte', async () => {
    const { chat, service } = montar();
    await service.handle(evento(texto('1', 'quanto entrou?')));
    await service.handle(evento(texto('2', 'e saiu?')));
    expect(chat.mock.calls[1][1]).toEqual([
      { role: 'user', text: 'quanto entrou?' },
      { role: 'assistant', text: 'Tudo bem, Gabi. O caixa está bem.' },
      { role: 'user', text: 'e saiu?' },
    ]);
  });

  it('áudio vira texto antes de ir para a Mint', async () => {
    const { chat, service } = montar('quanto eu tenho a receber');
    await service.handle(evento({ id: 'a1', from: '5511999990000', type: 'audio', audio: { id: 'm1' } }));
    expect(chat.mock.calls[0][1]).toEqual([{ role: 'user', text: 'quanto eu tenho a receber' }]);
  });

  it('áudio que não deu para ouvir pede para repetir, sem chamar a IA', async () => {
    const { chat, api, service } = montar('');
    await service.handle(evento({ id: 'a1', from: '5511999990000', type: 'audio', audio: { id: 'm1' } }));
    expect(chat).not.toHaveBeenCalled();
    expect(api.sent[0].text).toContain('Não consegui ouvir');
  });

  it('figura e outros tipos recebem aviso do que ela entende', async () => {
    const { chat, api, service } = montar();
    await service.handle(evento({ id: 'i1', from: '5511999990000', type: 'image' }));
    expect(chat).not.toHaveBeenCalled();
    expect(api.sent[0].text).toContain('texto e áudio');
  });

  it('se a Mint preparou algo, avisa que fica no painel para confirmar (nada é lançado pelo WhatsApp)', async () => {
    const { api, service } = montar('x', [{ type: 'propose' }]);
    await service.handle(evento(texto('1', 'lança 50 de café')));
    expect(api.sent[0].text).toContain('painel da Mintyo');
  });
});
