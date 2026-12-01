import { describe, expect, it } from 'vitest';
import {
  createVaultCredentials,
  decryptPayload,
  encryptPayload,
  INITIAL_VAULT_META,
  verifyPinAndDeriveKey,
} from '../utils/crypto';

describe('Confidential Vault Cryptography (PBKDF2 + AES-GCM-256)', () => {
  it('verifies salted PBKDF2-SHA256 metadata and rejects wrong PINs', async () => {
    expect(INITIAL_VAULT_META.iterations).toBeGreaterThanOrEqual(100_000);
    expect(INITIAL_VAULT_META.salt.length).toBeGreaterThanOrEqual(16);

    const invalidKey = await verifyPinAndDeriveKey('WRONGPIN', INITIAL_VAULT_META);
    expect(invalidKey).toBeNull();
  });

  it('encrypts and decrypts confidential notes with AES-GCM-256', async () => {
    const { meta, aesKey } = await createVaultCredentials('TEST-VAULT-PIN-01');
    const verifiedKey = await verifyPinAndDeriveKey('TEST-VAULT-PIN-01', meta);
    expect(verifiedKey).not.toBeNull();

    const secretNote = {
      id: 'cn-1',
      folderId: 'cf-1',
      title: 'Private Recovery Codes',
      contentHtml: '<p>Secret API key &amp; backup codes</p>',
      createdAt: '2026-12-01T12:00:00.000Z',
      updatedAt: '2026-12-01T12:00:00.000Z',
    };

    const encrypted = await encryptPayload(secretNote.id, secretNote, aesKey);
    expect(encrypted.ciphertext).not.toContain('Private Recovery Codes');
    expect(encrypted.iv.length).toBeGreaterThan(10);

    const decrypted = await decryptPayload<typeof secretNote>(encrypted, verifiedKey!);
    expect(decrypted).toEqual(secretNote);

    // Wrong key must fail authenticated decryption
    const { aesKey: otherKey } = await createVaultCredentials('OTHER-TEST-PIN');
    await expect(decryptPayload(encrypted, otherKey)).rejects.toThrow();
  });

  it('rotates PIN credentials with a fresh salt and verifier', async () => {
    const { meta, aesKey } = await createVaultCredentials('CUSTOM2026');
    expect(meta.salt).not.toBe(INITIAL_VAULT_META.salt);

    const verified = await verifyPinAndDeriveKey('CUSTOM2026', meta);
    expect(verified).not.toBeNull();

    const payload = { hello: 'vault' };
    const enc = await encryptPayload('test-1', payload, aesKey);
    const dec = await decryptPayload<typeof payload>(enc, verified!);
    expect(dec).toEqual(payload);
  });
});
