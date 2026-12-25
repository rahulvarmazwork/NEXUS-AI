import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AI_PROVIDER, ALLOW_PAID_CLOUD_AI } from './ai-engine/llm/ollamaClient.ts';
import { createApp } from './backend/src/app.ts';
import { getDb } from './backend/src/config/database.ts';
import { SERVER_CONFIG } from './backend/src/config/environment.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  getDb(); // Initialize zero-cost local SQLite auth & workspace database
  const app = createApp();

  const distPath = path.resolve(__dirname, 'dist');
  if (!SERVER_CONFIG.isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(SERVER_CONFIG.port, '0.0.0.0', () => {
    console.log(
      `NEXUS AI zero-cost server running on http://0.0.0.0:${SERVER_CONFIG.port} (AI_PROVIDER=${AI_PROVIDER}, ALLOW_PAID_CLOUD_AI=${ALLOW_PAID_CLOUD_AI})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start NEXUS AI server:', err);
  process.exit(1);
});
