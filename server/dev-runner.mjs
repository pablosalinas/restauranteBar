import { spawn } from 'node:child_process';

const api = spawn(process.execPath, ['server/dev-api.mjs'], { stdio: 'inherit' });
const vite = spawn('npx', ['vite', '--host'], { stdio: 'inherit', shell: true });

function cleanup() {
  api.kill();
  vite.kill();
  process.exit();
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
