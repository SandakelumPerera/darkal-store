import 'server-only';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (error, key) => error ? reject(error) : resolve(key));
  });
}

export async function hashAdminPassword(password: string) {
  if (!password || Buffer.byteLength(password, 'utf8') > 1024) throw new Error('Invalid password length.');
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${(await derive(password, salt)).toString('hex')}`;
}

export async function verifyAdminPassword(password: string, passwordHash: string) {
  if (!password || Buffer.byteLength(password, 'utf8') > 1024
    || !/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(passwordHash)) return false;
  const [, salt, expected] = passwordHash.split('$');
  return timingSafeEqual(await derive(password, Buffer.from(salt, 'hex')), Buffer.from(expected, 'hex'));
}
