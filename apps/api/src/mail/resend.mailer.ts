import { Mailer, type MailMessage } from './mailer.js';

// Resend pela API HTTP (sem SDK). Só envia para qualquer pessoa com um domínio verificado.
export class ResendMailer extends Mailer {
  constructor(
    private readonly from: string,
    private readonly apiKey: string,
  ) {
    super();
  }

  async send({ to, subject, text, html }: MailMessage): Promise<void> {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: this.from, to: [to], subject, text, html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Resend recusou o envio (HTTP ${response.status})`);
  }
}
