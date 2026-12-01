import { describe, expect, it } from 'vitest';
import {
  checkFirestoreDocSize,
  MAX_BATCH_WRITES,
  reconcileByUpdatedAt,
  stripUndefined,
} from '../services/firestoreSync';

describe('Firestore Sync Helpers & Conflict Preservation', () => {
  it('strips undefined fields recursively without altering valid values', () => {
    const input = {
      id: 'tt-1',
      title: 'DSA Practice',
      notes: undefined,
      nested: { a: 1, b: undefined },
      completed: false,
    };
    const cleaned = stripUndefined(input);
    expect(cleaned).toEqual({
      id: 'tt-1',
      title: 'DSA Practice',
      nested: { a: 1 },
      completed: false,
    });
    expect('notes' in cleaned).toBe(false);
  });

  it('enforces batch size <= 450 and checks 1 MiB document size guard', () => {
    expect(MAX_BATCH_WRITES).toBeLessThanOrEqual(450);

    const small = checkFirestoreDocSize({ id: 'n1', title: 'Hello', contentHtml: '<p>World</p>' });
    expect(small.ok).toBe(true);

    const huge = checkFirestoreDocSize({
      id: 'n2',
      ciphertext: 'A'.repeat(1_000_000),
    });
    expect(huge.ok).toBe(false);
  });

  it('reconciles by updatedAt and preserves conflicts for recovery', () => {
    const local = [
      { id: '1', title: 'Local Newer', updatedAt: '2026-12-01T12:00:00.000Z' },
      { id: '2', title: 'Local Older', updatedAt: '2026-12-01T08:00:00.000Z' },
      { id: '3', title: 'Local Only', updatedAt: '2026-12-01T09:00:00.000Z' },
    ];
    const cloud = [
      { id: '1', title: 'Cloud Older', updatedAt: '2026-12-01T10:00:00.000Z' },
      { id: '2', title: 'Cloud Newer', updatedAt: '2026-12-01T11:00:00.000Z' },
      { id: '4', title: 'Cloud Only', updatedAt: '2026-12-01T09:30:00.000Z' },
    ];

    const res = reconcileByUpdatedAt('ideas_notes', local, cloud);

    expect(res.merged.find((i) => i.id === '1')?.title).toBe('Local Newer');
    expect(res.merged.find((i) => i.id === '2')?.title).toBe('Cloud Newer');
    expect(res.merged.find((i) => i.id === '3')?.title).toBe('Local Only');
    expect(res.merged.find((i) => i.id === '4')?.title).toBe('Cloud Only');
    expect(res.toUpload.map((i) => i.id)).toEqual(['1', '3']);
    // Both conflicting items (id 1 and 2) are preserved in conflicts array!
    expect(res.conflicts).toHaveLength(2);
    expect(res.conflicts[0].localSnapshot).toBeDefined();
    expect(res.conflicts[0].cloudSnapshot).toBeDefined();
  });
});
