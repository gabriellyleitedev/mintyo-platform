import { ServiceUnavailableException } from '@nestjs/common';
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

const PARAMS = { N: 2 ** 17, r: 8, p: 1 } as const;
const KEY_LENGTH = 64;
const MAX_MEM = 256 * 1024 * 1024;

const run = (password: string, salt: Buffer, options: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, { ...options, maxmem: MAX_MEM }, (err, key) => (err ? reject(err) : resolve(key))),
  );

/** Cada scrypt usa ~128 MB: poucos ao mesmo tempo estouram a memória do servidor, então entram um por vez */
const MAX_WAITING = 16;
let tail: Promise<unknown> = Promise.resolve();
let waiting = 0;

const derive = (password: string, salt: Buffer, options: ScryptOptions): Promise<Buffer> => {
  if (waiting >= MAX_WAITING) return Promise.reject(new ServiceUnavailableException('Muita gente entrando agora. Tente de novo em instantes'));
  waiting++;
  const result = tail.then(() => run(password, salt, options));
  tail = result.catch(() => undefined).finally(() => waiting--);
  return result;
};

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, PARAMS);
  return ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p, salt.toString('base64url'), key.toString('base64url')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  const key = await derive(password, Buffer.from(salt, 'base64url'), { N: Number(n), r: Number(r), p: Number(p) });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

let dummy: Promise<string> | undefined;
export const dummyHash = () => (dummy ??= hashPassword(randomBytes(16).toString('hex')));
