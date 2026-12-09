// Cloudflare Pages cerca la 404 più vicina come <cartella>/404.html: sposta quella inglese.
import { renameSync, rmSync, existsSync } from 'node:fs';
if (existsSync('dist/en/404/index.html')) {
  renameSync('dist/en/404/index.html', 'dist/en/404.html');
  rmSync('dist/en/404', { recursive: true });
}
