import { appendFileSync, readFileSync } from 'node:fs';
import * as webpush from 'web-push';

const file = new URL('../.env', import.meta.url);
if (/^VAPID_PUBLIC_KEY=/m.test(readFileSync(file, 'utf8'))) {
  console.log('As chaves de notificação já estão no apps/api/.env');
} else {
  const { publicKey, privateKey } = webpush.generateVAPIDKeys();
  appendFileSync(file, `\nVAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${privateKey}\n`);
  console.log('Chaves de notificação gravadas no apps/api/.env');
}
