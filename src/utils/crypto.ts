import type { EncryptedRecord, VaultMeta } from '../types';

const PBKDF2_ITERATIONS = 310_000;

/**
 * Initial salted PBKDF2-SHA256 verifier for first-time vault initialization.
 * Plaintext PIN is never stored or embedded in client source code.
 */
export const INITIAL_VAULT_META: VaultMeta = {
  id: 'vault-meta',
  salt: 'fCb3o2Z8utuBnHex7B8kZg==',
  verifierHash: 'hq0f0WRFzGNIgrU/jn9X9+yVz/fqPPOyEwzouXRJGho=',
  iterations: PBKDF2_ITERATIONS,
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function deriveKeyMaterial(
  pin: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number
): Promise<{ verifierBytes: Uint8Array; aesKey: CryptoKey }> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  // Derive 512 bits: [0..32) for PIN verification, [32..64) for AES-256-GCM key
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    512
  );

  const allBytes = new Uint8Array(bits);
  const verifierBytes = allBytes.slice(0, 32);
  const keyBytes = allBytes.slice(32, 64);

  const aesKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  // Zero out temporary key material in memory
  keyBytes.fill(0);
  allBytes.fill(0);

  return { verifierBytes, aesKey };
}

/**
 * Verifies a user-entered PIN against stored PBKDF2-SHA256 verifier metadata.
 * Returns a non-extractable AES-GCM-256 CryptoKey if valid, or null if invalid.
 */
export async function verifyPinAndDeriveKey(
  pin: string,
  meta: VaultMeta
): Promise<CryptoKey | null> {
  if (!pin || !meta?.salt || !meta?.verifierHash) return null;
  const salt = fromBase64(meta.salt);
  const expectedVerifier = fromBase64(meta.verifierHash);
  const { verifierBytes, aesKey } = await deriveKeyMaterial(
    pin,
    salt,
    meta.iterations || PBKDF2_ITERATIONS
  );

  const isValid = constantTimeEqual(verifierBytes, expectedVerifier);
  verifierBytes.fill(0);

  return isValid ? aesKey : null;
}

/**
 * Generates fresh VaultMeta and AES-GCM-256 CryptoKey for a new PIN.
 */
export async function createVaultCredentials(
  newPin: string
): Promise<{ meta: VaultMeta; aesKey: CryptoKey }> {
  const saltBuffer = new ArrayBuffer(16);
  const salt = new Uint8Array(saltBuffer);
  crypto.getRandomValues(salt);

  const { verifierBytes, aesKey } = await deriveKeyMaterial(
    newPin,
    salt,
    PBKDF2_ITERATIONS
  );

  const meta: VaultMeta = {
    id: 'vault-meta',
    salt: toBase64(salt),
    verifierHash: toBase64(verifierBytes),
    iterations: PBKDF2_ITERATIONS,
    updatedAt: new Date().toISOString(),
  };

  verifierBytes.fill(0);
  return { meta, aesKey };
}

/**
 * Encrypts any JSON-serializable payload with AES-GCM-256 and a random 96-bit IV.
 */
export async function encryptPayload<T>(
  id: string,
  data: T,
  aesKey: CryptoKey
): Promise<EncryptedRecord> {
  const ivBuffer = new ArrayBuffer(12);
  const iv = new Uint8Array(ivBuffer);
  crypto.getRandomValues(iv);

  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoded
  );

  return {
    id,
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encrypted)),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Decrypts an AES-GCM-256 EncryptedRecord back to its typed object.
 */
export async function decryptPayload<T>(
  record: EncryptedRecord,
  aesKey: CryptoKey
): Promise<T> {
  const iv = fromBase64(record.iv);
  const ciphertext = fromBase64(record.ciphertext);

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    ciphertext
  );

  const json = new TextDecoder().decode(decrypted);
  return JSON.parse(json) as T;
}
