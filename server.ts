import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  bulkUpsertCatalogItemsInDb,
  deleteCatalogItemInDb,
  deleteProjectInDb,
  deleteStandardRowInDb,
  getCatalogFromDb,
  getOrCreateUser,
  getProjectByKey,
  getTechnicalStandardsFromDb,
  isAdminEmail,
  listUserProjects,
  recordProjectFileExport,
  renameProjectInDb,
  saveProjectToDb,
  upsertCatalogItemInDb,
  upsertStandardRowInDb,
} from './src/db/projects.ts';
import type {
  CatalogItem,
  TechnicalStandardTableKey,
  VerificationSummary,
  VrfProject,
} from './src/types/vrf.ts';

dotenv.config();

const app = express();
const PORT = 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

// Preview-origin CORS middleware (never wildcard on authenticated routes)
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    const allowed =
      /^https?:\/\/(?:(?:[^:]+\.)?localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(origin) ||
      /^https:\/\/[a-z0-9-]+\.(?:[a-z0-9-]+\.)*run\.app(?::\d+)?$/i.test(origin) ||
      /^https:\/\/(?:[a-z0-9-]+\.)*aistudio\.google\.com(?::\d+)?$/i.test(origin) ||
      (process.env.APP_URL ? origin === process.env.APP_URL : false);

    if (allowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type');
    }
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// Public health endpoint (does not probe DB on startup)
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Authenticated User Profile & Sync
app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!.name as string | undefined) ?? ''
    );
    const isAdmin = user.role === 'admin' || isAdminEmail(req.user!.email);
    res.json({ user, isAdmin });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load profile';
    res.status(500).json({ error: message });
  }
});

// Blue Star Technical Standards Database (5 Separate Tables; Read All, Admin-Only Write)
const VALID_STANDARD_TABLES = new Set<TechnicalStandardTableKey>([
  'odu_branch_piping',
  'first_branch_piping',
  'odu_field_connections',
  'idu_field_connections',
  'refnet_standards',
]);

app.get('/api/standards', async (_req, res) => {
  try {
    const standards = await getTechnicalStandardsFromDb();
    res.json({ standards });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load technical standards';
    res.status(500).json({ error: message });
  }
});

app.post('/api/standards/:tableKey', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!.name as string | undefined) ?? ''
    );
    if (dbUser.role !== 'admin' && !isAdminEmail(req.user!.email)) {
      res.status(403).json({
        error: 'Forbidden: Only authorized Blue Star Admin can edit technical standards.',
      });
      return;
    }
    const tableKey = String(req.params.tableKey || '') as TechnicalStandardTableKey;
    if (!VALID_STANDARD_TABLES.has(tableKey)) {
      res.status(400).json({ error: 'Invalid standard table key.' });
      return;
    }
    const row = await upsertStandardRowInDb(
      tableKey,
      (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>
    );
    const standards = await getTechnicalStandardsFromDb();
    res.json({ row, standards });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to save standard row';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/standards/:tableKey/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!.name as string | undefined) ?? ''
    );
    if (dbUser.role !== 'admin' && !isAdminEmail(req.user!.email)) {
      res.status(403).json({
        error: 'Forbidden: Only authorized Blue Star Admin can delete technical standards.',
      });
      return;
    }
    const tableKey = String(req.params.tableKey || '') as TechnicalStandardTableKey;
    const rowId = Number(req.params.id);
    if (!VALID_STANDARD_TABLES.has(tableKey) || !Number.isInteger(rowId) || rowId <= 0) {
      res.status(400).json({ error: 'Invalid standard table key or row ID.' });
      return;
    }
    const deleted = await deleteStandardRowInDb(tableKey, rowId);
    if (!deleted) {
      res.status(404).json({ error: 'Standard row not found.' });
      return;
    }
    const standards = await getTechnicalStandardsFromDb();
    res.json({ deleted: true, standards });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete standard row';
    res.status(500).json({ error: message });
  }
});

// Equipment Catalog API (seeded & editable in PostgreSQL)
app.get('/api/catalog', requireAuth, async (_req: AuthRequest, res) => {
  try {
    const items = await getCatalogFromDb();
    res.json({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load catalog';
    res.status(500).json({ error: message });
  }
});

app.post('/api/catalog', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body as CatalogItem;
    if (!body || !body.modelNumber || !body.category || !body.type) {
      res.status(400).json({ error: 'Model number, category, and type are required.' });
      return;
    }
    if (body.imageDataUrl) {
      const img = String(body.imageDataUrl).trim();
      const validDataUrl = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(img);
      const validHttps = /^https:\/\/[^\s"'<>]+$/i.test(img);
      if (img.length > 500_000 || (!validDataUrl && !validHttps)) {
        res.status(400).json({ error: 'Invalid or oversized product image format.' });
        return;
      }
    }
    const saved = await upsertCatalogItemInDb(req.user!.uid, body);
    res.json({ item: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to save catalog model';
    res.status(500).json({ error: message });
  }
});

app.post('/api/catalog/import', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { items } = req.body as { items?: CatalogItem[] };
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Catalog items array is required.' });
      return;
    }
    const importedCount = await bulkUpsertCatalogItemsInDb(req.user!.uid, items);
    const catalog = await getCatalogFromDb();
    res.json({ importedCount, items: catalog });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to import catalog';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/catalog/:modelNumber', requireAuth, async (req: AuthRequest, res) => {
  try {
    const modelNumber = decodeURIComponent(String(req.params.modelNumber || ''));
    if (!modelNumber) {
      res.status(400).json({ error: 'Model number is required.' });
      return;
    }
    const ok = await deleteCatalogItemInDb(modelNumber);
    if (!ok) {
      res.status(404).json({ error: 'Model not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete catalog model';
    res.status(500).json({ error: message });
  }
});

// Projects CRUD API (Enforces ownership per user)
app.get('/api/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!.name as string | undefined) ?? ''
    );
    const list = await listUserProjects(dbUser.id);
    res.json({ projects: list });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to list projects';
    res.status(500).json({ error: message });
  }
});

app.get('/api/projects/:projectKey', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const project = await getProjectByKey(dbUser.id, String(req.params.projectKey));
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load project';
    res.status(500).json({ error: message });
  }
});

app.post('/api/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!.name as string | undefined) ?? ''
    );
    const { project, summary } = req.body as {
      project?: VrfProject;
      summary?: VerificationSummary;
    };
    if (!project || !project.id || !project.details) {
      res.status(400).json({ error: 'Valid project payload is required.' });
      return;
    }
    const saved = await saveProjectToDb(dbUser.id, project, summary);
    res.json({ saved: { id: saved.id, projectKey: saved.projectKey, updatedAt: saved.updatedAt } });
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN_PROJECT_OWNERSHIP') {
      res.status(403).json({ error: 'Forbidden: Project belongs to another account.' });
      return;
    }
    const message = error instanceof Error ? error.message : 'Failed to save project';
    res.status(500).json({ error: message });
  }
});

app.post('/api/projects/:projectKey/duplicate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const source = await getProjectByKey(dbUser.id, String(req.params.projectKey));
    if (!source) {
      res.status(404).json({ error: 'Source project not found.' });
      return;
    }
    const newName =
      typeof req.body?.projectName === 'string' && req.body.projectName.trim()
        ? req.body.projectName.trim()
        : `${source.details.projectName} (Copy)`;
    const cloned: VrfProject = {
      ...structuredClone(source),
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      lastSavedAt: new Date().toISOString(),
      details: {
        ...source.details,
        projectName: newName,
      },
    };
    await saveProjectToDb(dbUser.id, cloned);
    res.json({ project: cloned });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to duplicate project';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/projects/:projectKey/rename', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const rawName = typeof req.body?.projectName === 'string' ? req.body.projectName.trim() : '';
    if (!rawName || rawName.length > 200) {
      res.status(400).json({ error: 'Valid projectName (1–200 chars) is required.' });
      return;
    }
    const updated = await renameProjectInDb(dbUser.id, String(req.params.projectKey), rawName);
    if (!updated) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to rename project';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/projects/:projectKey', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ok = await deleteProjectInDb(dbUser.id, String(req.params.projectKey));
    if (!ok) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete project';
    res.status(500).json({ error: message });
  }
});

app.post('/api/projects/:projectKey/files', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const { fileName, fileType, byteSize } = req.body as {
      fileName: string;
      fileType: string;
      byteSize: number;
    };
    if (fileName && fileType) {
      await recordProjectFileExport(
        dbUser.id,
        String(req.params.projectKey),
        fileName,
        fileType,
        Number(byteSize) || 0
      );
    }
    res.json({ recorded: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to record file export';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VRF Engineering Designer server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
