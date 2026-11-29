import { afterEach, describe, expect, it, vi } from 'vitest';
import { GmailMailer } from './gmail.mailer.js';
import { GoogleScriptMailer } from './google-script.mailer.js';
import { createMailer } from './mail.module.js';
import { ConsoleMailer } from './mailer.js';
import { ResendMailer } from './resend.mailer.js';

const FROM = 'Mintyo <oi@mintyo.com.br>';
const SCRIPT = 'https://script.google.com/macros/s/abc/exec';

afterEach(() => vi.unstubAllGlobals());

describe('createMailer', () => {
  it('escolhe o envio pelo MAIL_PROVIDER', () => {
    expect(createMailer({ MAIL_PROVIDER: 'console' })).toBeInstanceOf(ConsoleMailer);
    expect(createMailer({ MAIL_PROVIDER: 'gmail', MAIL_FROM: FROM, GMAIL_USER: 'mintyo.app@gmail.com', GMAIL_APP_PASSWORD: 'abcdefghijklmnop' })).toBeInstanceOf(GmailMailer);
    expect(createMailer({ MAIL_PROVIDER: 'resend', MAIL_FROM: FROM, RESEND_API_KEY: 're_teste' })).toBeInstanceOf(ResendMailer);
    expect(createMailer({ MAIL_PROVIDER: 'google-script', MAIL_SCRIPT_URL: SCRIPT, MAIL_SCRIPT_SECRET: 's'.repeat(32) })).toBeInstanceOf(GoogleScriptMailer);
  });
});

describe('GoogleScriptMailer', () => {
  it('manda o segredo e a mensagem; "ok" do script é sucesso', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(new Response('ok', { status: 200 }));
    vi.stubGlobal('fetch', fetchFalso);
    await new GoogleScriptMailer(SCRIPT, 'segredo').send({ to: 'ana@teste.dev', subject: 'Oi', text: 'Olá', html: '<p>Olá</p>' });
    const [url, opcoes] = fetchFalso.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(SCRIPT);
    expect(JSON.parse(opcoes.body as string)).toEqual({ secret: 'segredo', to: 'ana@teste.dev', subject: 'Oi', text: 'Olá', html: '<p>Olá</p>' });
  });

  it('segredo errado ("negado") vira falha, sem expor o segredo', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('negado', { status: 200 })));
    const envio = new GoogleScriptMailer(SCRIPT, 'segredo-super').send({ to: 'ana@teste.dev', subject: 'Oi', text: 'Olá', html: '<p>Olá</p>' });
    await expect(envio).rejects.toThrow('O script do Google recusou o envio (HTTP 200)');
    await expect(envio).rejects.not.toThrow(/segredo-super/);
  });
});

describe('ResendMailer', () => {
  it('manda remetente, destino e texto com a chave no cabeçalho', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchFalso);
    await new ResendMailer(FROM, 're_teste').send({ to: 'ana@teste.dev', subject: 'Oi', text: 'Olá', html: '<p>Olá</p>' });
    const [url, opcoes] = fetchFalso.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(opcoes.headers).toMatchObject({ Authorization: 'Bearer re_teste' });
    expect(JSON.parse(opcoes.body as string)).toEqual({ from: FROM, to: ['ana@teste.dev'], subject: 'Oi', text: 'Olá', html: '<p>Olá</p>' });
  });

  it('recusa do Resend vira erro sem expor a chave', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 403 })));
    const envio = new ResendMailer(FROM, 're_segredo').send({ to: 'ana@teste.dev', subject: 'Oi', text: 'Olá', html: '<p>Olá</p>' });
    await expect(envio).rejects.toThrow('Resend recusou o envio (HTTP 403)');
    await expect(envio).rejects.not.toThrow(/re_segredo/);
  });
});
