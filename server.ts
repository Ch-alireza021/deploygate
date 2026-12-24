import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  handleCheckUrl,
  handleInspectRepo,
  handleTriggerDeploy,
} from './server/handlers.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.post('/api/inspect-repo', async (req, res) => {
    const result = await handleInspectRepo(req.body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/trigger-deploy', async (req, res) => {
    const result = await handleTriggerDeploy(req.body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/check-url', async (req, res) => {
    const result = await handleCheckUrl(req.body);
    res.status(result.status).json(result.body);
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DeployGate server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
