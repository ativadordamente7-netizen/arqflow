import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads');
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB

fs.mkdirSync(UPLOAD_ROOT, { recursive: true });

// Verify ID tokens with firebase-admin (no IAM needed, works on every project)
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

interface AuthenticatedRequest extends Request {
  authUser?: DecodedIdToken;
}

const SAFE_UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_FILENAME_REGEX = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp)$/;

function detectImageExtension(buffer: Buffer): { ext: 'jpg' | 'png' | 'webp'; mime: string } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  return null;
}

function resolveConfinedPath(uid: string, filename?: string): string | null {
  if (!SAFE_UID_REGEX.test(uid)) return null;
  const userDir = path.resolve(UPLOAD_ROOT, uid);
  if (!userDir.startsWith(UPLOAD_ROOT + path.sep)) return null;
  if (!filename) return userDir;

  if (!SAFE_FILENAME_REGEX.test(filename)) return null;
  const filePath = path.resolve(userDir, filename);
  if (!filePath.startsWith(userDir + path.sep)) return null;
  return filePath;
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação obrigatória.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Token inválido.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Confirme seu e-mail para enviar fotografias.' });
      return;
    }
    req.authUser = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Sessão expirada ou inválida. Faça login novamente.' });
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Authenticated photo upload (binary image body)
  app.post(
    '/api/media/upload',
    requireAuth,
    express.raw({
      type: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
      limit: MAX_UPLOAD_BYTES,
    }),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const uid = req.authUser?.uid;
        if (!uid) {
          res.status(401).json({ error: 'Usuário não autenticado.' });
          return;
        }

        const body = req.body;
        if (!Buffer.isBuffer(body) || body.length === 0) {
          res.status(400).json({ error: 'Arquivo de imagem vazio ou formato não suportado.' });
          return;
        }

        const detected = detectImageExtension(body);
        if (!detected) {
          res.status(400).json({ error: 'Formato inválido. Utilize JPEG, PNG ou WebP.' });
          return;
        }

        const userDir = resolveConfinedPath(uid);
        if (!userDir) {
          res.status(400).json({ error: 'Identificador de usuário inválido.' });
          return;
        }

        await fs.promises.mkdir(userDir, { recursive: true });
        const filename = `${crypto.randomUUID()}.${detected.ext}`;
        const filePath = resolveConfinedPath(uid, filename);
        if (!filePath) {
          res.status(400).json({ error: 'Caminho de arquivo inválido.' });
          return;
        }

        await fs.promises.writeFile(filePath, body);
        res.status(201).json({
          mediaKey: `${uid}/${filename}`,
          imageUrl: `/api/media/${uid}/${filename}`,
        });
      } catch (err) {
        console.error('Upload error:', err);
        res.status(500).json({ error: 'Não foi possível salvar a fotografia.' });
      }
    },
  );

  // Serve uploaded photos safely via unguessable UUID keys
  app.get('/api/media/:uid/:filename', async (req: Request, res: Response) => {
    const uid = String(req.params.uid || '');
    const filename = String(req.params.filename || '');
    const filePath = resolveConfinedPath(uid, filename);

    if (!filePath) {
      res.status(404).end();
      return;
    }

    try {
      await fs.promises.access(filePath, fs.constants.R_OK);
      const ext = path.extname(filename).toLowerCase();
      const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      res.setHeader('Content-Type', mime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.sendFile(filePath);
    } catch {
      res.status(404).end();
    }
  });

  // Authenticated photo delete (owner only)
  app.delete('/api/media/:uid/:filename', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const uid = String(req.params.uid || '');
    const filename = String(req.params.filename || '');

    if (req.authUser?.uid !== uid) {
      res.status(403).json({ error: 'Sem permissão para remover este arquivo.' });
      return;
    }

    const filePath = resolveConfinedPath(uid, filename);
    if (!filePath) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    try {
      await fs.promises.unlink(filePath);
      res.json({ deleted: true });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        res.json({ deleted: true });
        return;
      }
      res.status(500).json({ error: 'Erro ao remover fotografia.' });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ARQFLOW server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ARQFLOW server:', err);
  process.exit(1);
});
