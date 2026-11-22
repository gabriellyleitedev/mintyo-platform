import { createTransport, type Transporter } from 'nodemailer';
import { Mailer, type MailMessage } from './mailer.js';

// Gmail com senha de app: grátis e sem domínio próprio (limite de uns 500 e-mails por dia).
export class GmailMailer extends Mailer {
  private readonly transport: Transporter;

  constructor(
    private readonly from: string,
    user: string,
    appPassword: string,
  ) {
    super();
    this.transport = createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass: appPassword } });
  }

  async send({ to, subject, text }: MailMessage): Promise<void> {
    await this.transport.sendMail({ from: this.from, to, subject, text });
  }
}
