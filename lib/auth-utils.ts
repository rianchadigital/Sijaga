import { AdminAccount } from './types';

/**
 * Computes a salted SHA-256 hex digest in the browser using SubtleCrypto.
 * Falls back cleanly to a deterministic hash if SubtleCrypto is unavailable.
 */
export async function hashPassword(password: string): Promise<string> {
  const salted = `pkm_kss_auth_v1::${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(salted);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16)}`;
}

/**
 * Default Admin / PIC accounts initialized on first load.
 * Default credentials (changeable anytime in Pengaturan & Database):
 *  - admin / pkmkss2026 (Admin & PIC Kepegawaian)
 *  - pimpinan / pimpinan2026 (Kepala Puskesmas / Pimpinan)
 */
export async function getDefaultAdminAccounts(): Promise<AdminAccount[]> {
  const [adminHash, pimpinanHash] = await Promise.all([
    hashPassword('pkmkss2026'),
    hashPassword('pimpinan2026'),
  ]);
  return [
    {
      id: 'adm-1',
      username: 'admin',
      displayName: 'Saeful Muslimin, SKM',
      roleTitle: 'PIC Kepegawaian / Kasubbag TU',
      passwordHash: adminHash,
    },
    {
      id: 'adm-2',
      username: 'pimpinan',
      displayName: 'dr. Ignatius Dendy Purnama',
      roleTitle: 'Kepala Puskesmas / Pimpinan',
      passwordHash: pimpinanHash,
    },
  ];
}
