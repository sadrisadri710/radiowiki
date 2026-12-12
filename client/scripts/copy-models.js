// Copies the face-api model weights the app uses into public/models.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pkgDir = path.dirname(require.resolve('@vladmandic/face-api/package.json'));
const src = path.join(pkgDir, 'model');
const dest = path.resolve('public/models');
fs.mkdirSync(dest, { recursive: true });
const wanted = ['tiny_face_detector_model', 'face_landmark_68_model', 'face_recognition_model'];
for (const f of fs.readdirSync(src)) {
  if (wanted.some((w) => f.startsWith(w))) fs.copyFileSync(path.join(src, f), path.join(dest, f));
}
console.log('face-api models copied to', dest);
