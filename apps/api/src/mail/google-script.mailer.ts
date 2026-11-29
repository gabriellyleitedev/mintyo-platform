import { Mailer, type MailMessage } from './mailer.js';

// Envia pelo Gmail da Mintyo através de um Google Apps Script (google-script/enviar-email.gs), por HTTPS.
export class GoogleScriptMailer extends Mailer {
  constructor(
    private readonly url: string,
    private readonly secret: string,
  ) {
    super();
  }

  async send({ to, subject, text, html }: MailMessage): Promise<void> {
    const response = await fetch(this.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: this.secret, to, subject, text, html }),
      signal: AbortSignal.timeout(15_000),
    });
    const answer = response.ok ? (await response.text()).trim() : '';
    if (answer !== 'ok') throw new Error(`O script do Google recusou o envio (HTTP ${response.status})`);
  }
}
