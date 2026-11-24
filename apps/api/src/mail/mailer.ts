import { Logger } from '@nestjs/common';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export abstract class Mailer {
  abstract send(message: MailMessage): Promise<void>;
}

// Em desenvolvimento o e-mail aparece no terminal da API em vez de ser enviado.
export class ConsoleMailer extends Mailer {
  private readonly logger = new Logger('Mailer');

  send({ to, subject, text }: MailMessage): Promise<void> {
    this.logger.log(`Para ${to}: ${subject}\n${text}`);
    return Promise.resolve();
  }
}
