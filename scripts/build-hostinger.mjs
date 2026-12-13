import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const rootDir = process.cwd();
const apiDir = path.join(rootDir, 'app', 'api');
const backupApiDir = path.join(rootDir, '.tmp_api_backup_hostinger');

let movedApi = false;

try {
  // Next.js static export (`output: 'export'`) does not allow Route Handlers under app/api.
  // Temporarily stash app/api while building static files for Hostinger Shared Hosting (public_html).
  if (fs.existsSync(apiDir)) {
    if (fs.existsSync(backupApiDir)) {
      fs.rmSync(backupApiDir, { recursive: true, force: true });
    }
    fs.renameSync(apiDir, backupApiDir);
    movedApi = true;
  }

  console.log('[SIJAGA] Building static bundle for Hostinger (output -> out/)...');
  execSync('npx next build', {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOSTINGER_STATIC: '1',
    },
  });

  console.log('\n[SIJAGA] Selesai! Upload seluruh isi folder "out/" ke public_html Hostinger Anda.');
} finally {
  if (movedApi && fs.existsSync(backupApiDir)) {
    fs.renameSync(backupApiDir, apiDir);
  }
}
