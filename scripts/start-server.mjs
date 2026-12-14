import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const rootDir = process.cwd();
const standaloneDir = path.join(rootDir, '.next', 'standalone');
const standaloneServer = path.join(standaloneDir, 'server.js');
const nextStaticSrc = path.join(rootDir, '.next', 'static');
const nextStaticDest = path.join(standaloneDir, '.next', 'static');
const publicSrc = path.join(rootDir, 'public');
const publicDest = path.join(standaloneDir, 'public');

const rawPort = Number(process.env.PORT);
const port = Number.isInteger(rawPort) && rawPort > 0 && rawPort <= 65535 ? String(rawPort) : '3000';
const hostname = process.env.HOSTNAME || '0.0.0.0';

if (fs.existsSync(standaloneServer)) {
  // Ensure static assets and public folder are present inside standalone bundle
  if (fs.existsSync(nextStaticSrc) && !fs.existsSync(nextStaticDest)) {
    fs.cpSync(nextStaticSrc, nextStaticDest, { recursive: true });
  }
  if (fs.existsSync(publicSrc) && !fs.existsSync(publicDest)) {
    fs.cpSync(publicSrc, publicDest, { recursive: true });
  }

  const child = spawn(process.execPath, [standaloneServer], {
    cwd: standaloneDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: port,
      HOSTNAME: hostname,
    },
  });

  child.on('exit', (code) => {
    process.exit(code ?? 0);
  });
} else {
  const nextBin = path.join(rootDir, 'node_modules', 'next', 'dist', 'bin', 'next');
  const child = spawn(process.execPath, [nextBin, 'start', '-H', hostname, '-p', port], {
    cwd: rootDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: port,
    },
  });

  child.on('exit', (code) => {
    process.exit(code ?? 0);
  });
}
