import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function requireKey() {
  const hex = process.env.VIDEO_ENCRYPTION_KEY;
  if (!hex || !/^[0-9a-f]{64}$/i.test(hex)) {
    throw new Error('VIDEO_ENCRYPTION_KEY must be 64 hex chars (32 bytes). Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
  }
  return Buffer.from(hex, 'hex');
}

export const config = {
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '127.0.0.1',
  dataDir: process.env.DATA_DIR || path.join(root, 'data'),
  clientDist: path.join(root, 'client', 'dist'),
  get videoKey() { return requireKey(); },
  // Euclidean distance between 128-d face descriptors; face-api recommends 0.6, we are stricter.
  faceMatchThreshold: Number(process.env.FACE_MATCH_THRESHOLD || 0.5),
  sessionDays: Number(process.env.SESSION_DAYS || 7),
  defaultRetentionDays: 90,
  maxVideoBytes: 15 * 1024 * 1024,
  // Version of the consent texts shown at signup; bump when the texts change.
  consentVersion: process.env.CONSENT_VERSION || '2026-12-12',
};
