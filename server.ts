import 'dotenv/config';
import express, { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import {
  setupMultiplayerWebSockets,
  handleMultiplayerRestRoutes,
} from './src/server/multiplayerEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '4mb' }));
app.use((_req, res, next) => {
  res.setHeader('Permissions-Policy', 'microphone=*');
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    onboardEngine: 'lazarus-bicameral-slm',
    timestamp: new Date().toISOString(),
  });
});

// Mount real-time multiplayer REST fallback routes
handleMultiplayerRestRoutes(app);

// Ensure unknown /api/* paths and Express body-parser errors return clean JSON rather than HTML.
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'That testament relay channel does not exist.' });
});

app.use((err: unknown, req: Request, res: Response, next: express.NextFunction) => {
  if (!req.path.startsWith('/api/')) {
    next(err);
    return;
  }
  const errObj = err as { status?: number; type?: string };
  if (errObj?.type === 'entity.too.large' || errObj?.status === 413) {
    res.status(413).json({
      error: 'Transmission payload exceeded the relay limit.',
    });
    return;
  }
  res.status(errObj?.status && errObj.status >= 400 ? errObj.status : 400).json({
    error: 'Static disrupted the incoming relay transmission.',
  });
});

async function startServer() {
  const server = http.createServer(app);

  const wss = new WebSocketServer({ server, path: '/ws/multiplayer' });
  setupMultiplayerWebSockets(wss);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`The Testament of Want server & multiplayer active on http://0.0.0.0:${PORT}`);
  });
}

startServer();
