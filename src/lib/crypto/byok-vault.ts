import crypto from 'node:crypto';

export interface EncryptedSecretPayload {
  ciphertextB64: string;
  ivB64: string;
  authTagB64: string;
  keyVersion: number;
}

const AES_ALGO = 'aes-256-gcm';
const IV_BYTES = 12;
const KEY_VERSION = 1;
const SCRYPT_KEYLEN = 64;

function getEncryptionKeyBuffer(): Buffer {
  const hex = (process.env.BYOK_ENCRYPTION_KEY_HEX ?? '').trim();
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error(
      'BYOK_ENCRYPTION_KEY_HEX belum dikonfigurasi atau bukan 64 karakter hex (32 byte).'
    );
  }
  return Buffer.from(hex, 'hex');
}

/**
 * Encrypts a BYOK API key with AES-256-GCM bound to tenant+provider AAD.
 */
export function encryptSecret(
  plaintext: string,
  aadContext: string
): EncryptedSecretPayload {
  const trimmed = plaintext.trim();
  if (!trimmed) {
    throw new Error('Kunci API tidak boleh kosong.');
  }

  const key = getEncryptionKeyBuffer();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(AES_ALGO, key, iv);
  cipher.setAAD(Buffer.from(aadContext, 'utf8'));

  const encrypted = Buffer.concat([
    cipher.update(trimmed, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertextB64: encrypted.toString('base64'),
    ivB64: iv.toString('base64'),
    authTagB64: authTag.toString('base64'),
    keyVersion: KEY_VERSION,
  };
}

/**
 * Decrypts a stored BYOK secret in server memory; rejects tampered ciphertext or wrong AAD.
 */
export function decryptSecret(
  payload: Pick<EncryptedSecretPayload, 'ciphertextB64' | 'ivB64' | 'authTagB64'>,
  aadContext: string
): string {
  const key = getEncryptionKeyBuffer();
  const iv = Buffer.from(payload.ivB64, 'base64');
  const authTag = Buffer.from(payload.authTagB64, 'base64');
  const ciphertext = Buffer.from(payload.ciphertextB64, 'base64');

  const decipher = crypto.createDecipheriv(AES_ALGO, key, iv);
  decipher.setAAD(Buffer.from(aadContext, 'utf8'));
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

/**
 * Produces a non-reversible display hint (e.g., AIza...9X2Q) safe to send to browsers.
 */
export function maskApiKey(rawKey: string): string {
  const clean = rawKey.trim();
  if (clean.length <= 10) {
    return `****...${clean.slice(-2)}`;
  }
  return `${clean.slice(0, 4)}...${clean.slice(-4)}`;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHex] = parts;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, expectedBuf.length, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  if (derived.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
