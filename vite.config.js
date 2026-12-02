import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { buildRankings } from './scripts/build-rankings.mjs';
import { createReadStream, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const base = '/china-animate/';
const rankingPath = `${base}ranking-data/`;

export default defineConfig({
  plugins: [react(), {
    name: 'ranking-data',
    configureServer(server) {
      const dir = mkdtempSync(join(tmpdir(), 'china-rankings-'));
      server.httpServer?.once('close', () => rmSync(dir, { recursive: true, force: true }));
      buildRankings(dir);
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0];
        if (!url?.startsWith(rankingPath)) return next();
        const file = url.slice(rankingPath.length);
        if (!/^(?:manifest\.json|[a-f0-9]{20}\/(?:terms|\d+-\d+)\.json)$/.test(file)) return next();
        const path = join(dir, 'ranking-data', file);
        if (!existsSync(path)) return next();
        res.setHeader('Content-Type', 'application/json');
        createReadStream(path).pipe(res);
      });
    },
    writeBundle({ dir }) {
      buildRankings(resolve(dir));
      rmSync(join(dir, 'data', 'videos.json'));
    },
  }],
  base: '/china-animate/',
});
