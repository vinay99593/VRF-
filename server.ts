import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';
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

// =========================================================================
// Server-Side Gemini AI Drawing Assistant Routes (NEVER exposes API key)
// =========================================================================
const AI_MODEL_NAME = 'gemini-4-hydrogen';
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BASE64_CHARS = 6_500_000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

const aiActionItemSchema = {
  type: Type.OBJECT,
  properties: {
    type: {
      type: Type.STRING,
      description:
        'One of: addEquipment, updateEquipment, deleteEquipment, moveEquipment, addPipe, connectEquipment, addRefnet, updatePipeSize, calculateSystem, validateDrawing, getDrawingState',
    },
    equipmentId: { type: Type.STRING },
    category: {
      type: Type.STRING,
      description: 'INDOOR_UNIT, OUTDOOR_UNIT, REFRIGERANT_ACCESSORY, or OTHER_EQUIPMENT',
    },
    equipmentType: { type: Type.STRING },
    modelNumber: { type: Type.STRING },
    requiredTr: { type: Type.NUMBER },
    quantity: { type: Type.NUMBER },
    systemId: { type: Type.STRING },
    floor: { type: Type.STRING },
    room: { type: Type.STRING },
    sldX: { type: Type.NUMBER },
    sldY: { type: Type.NUMBER },
    pipeLengthM: { type: Type.NUMBER },
    elevationM: { type: Type.NUMBER },
    fromEquipmentId: { type: Type.STRING },
    toEquipmentId: { type: Type.STRING },
    toEquipmentIds: { type: Type.ARRAY, items: { type: Type.STRING } },
    pipeId: { type: Type.STRING },
    pipeType: { type: Type.STRING },
    liquidDiaMm: { type: Type.NUMBER },
    gasDiaMm: { type: Type.NUMBER },
    manualOverride: { type: Type.BOOLEAN },
    overrideReason: { type: Type.STRING },
    elbowCount: { type: Type.NUMBER },
    isOutdoorHeader: { type: Type.BOOLEAN },
  },
  required: ['type'],
};

function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error || 'AI request failed');
  const lower = raw.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('api key not valid')) {
    return {
      status: 401,
      message: 'Invalid GEMINI_API_KEY configured on the server. Update GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate limit')) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota exceeded. Please wait briefly and try again.',
    };
  }
  if (lower.includes('404') || lower.includes('not found')) {
    return {
      status: 502,
      message: `Gemini model "${AI_MODEL_NAME}" returned an error: ${raw}`,
    };
  }
  return { status: 502, message: `Gemini AI request failed: ${raw}` };
}

app.post('/api/ai/command', async (req, res) => {
  try {
    const { prompt, drawingState, catalogSummary, standardsSummary, history } = (req.body || {}) as {
      prompt?: unknown;
      drawingState?: unknown;
      catalogSummary?: unknown;
      standardsSummary?: unknown;
      history?: unknown;
    };

    const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
    if (!cleanPrompt || cleanPrompt.length > 4000) {
      res.status(400).json({ error: 'Prompt must be a non-empty string (max 4000 characters).' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable the real AI Drawing Assistant.',
      });
      return;
    }

    const systemInstruction = `You are the Blue Star VRF CAD Drawing Assistant embedded inside an engineering SLD application.
CRITICAL ENGINEERING RULES:
1. ONLY use model numbers and capacities explicitly present in the provided Blue Star catalogSummary. NEVER invent model numbers, capacities, pipe diameters, or refnets.
2. NEVER mix Top Discharge and Side Discharge ODUs inside the same system. Respect the active system dischargeType.
3. Maximum 4 ODUs per VRF system.
4. For pipe sizing and Refnets, DO NOT guess diameters manually — use "connectEquipment" / "addPipe" / "addRefnet" / "calculateSystem" so the deterministic Blue Star Table 4 and Refnet standards engine computes sizes automatically.
5. Only use "updatePipeSize" with manualOverride=true if the user explicitly requests overriding a specific pipe diameter and states a reason.
6. Set requiresConfirmation=true for any destructive operation such as "deleteEquipment" or large modifications.
7. If a requested IDU capacity/model is missing from catalogSummary, report it clearly in warnings/uncertainties and DO NOT substitute an unrelated model.
8. Return structured JSON actions strictly using the schema.`;

    const contextPayload = JSON.stringify({
      userCommand: cleanPrompt,
      drawingState: drawingState || {},
      catalogSummary: typeof catalogSummary === 'string' ? catalogSummary.slice(0, 8000) : '',
      standardsSummary: typeof standardsSummary === 'string' ? standardsSummary.slice(0, 4000) : '',
      recentHistory: Array.isArray(history) ? history.slice(-6) : [],
    });

    const response = await ai.models.generateContent({
      model: AI_MODEL_NAME,
      contents: contextPayload,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            assistantMessage: { type: Type.STRING },
            requiresConfirmation: { type: Type.BOOLEAN },
            confirmationPrompt: { type: Type.STRING },
            uncertainties: { type: Type.ARRAY, items: { type: Type.STRING } },
            warnings: { type: Type.ARRAY, items: { type: Type.STRING } },
            actions: { type: Type.ARRAY, items: aiActionItemSchema },
          },
          required: ['assistantMessage', 'requiresConfirmation', 'actions'],
        },
      },
    });

    const text = response.text;
    if (!text) {
      res.status(502).json({ error: 'Gemini returned an empty response.' });
      return;
    }

    const parsed = JSON.parse(text) as Record<string, unknown>;
    res.json(parsed);
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/ai/analyze-image', async (req, res) => {
  try {
    const { prompt, imageBase64, mimeType, drawingState, catalogSummary } = (req.body || {}) as {
      prompt?: unknown;
      imageBase64?: unknown;
      mimeType?: unknown;
      drawingState?: unknown;
      catalogSummary?: unknown;
    };

    const rawMime = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : '';
    const cleanMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    const cleanBase64 = typeof imageBase64 === 'string' ? imageBase64.trim() : '';
    const cleanPrompt =
      typeof prompt === 'string' && prompt.trim()
        ? prompt.trim().slice(0, 2000)
        : 'Analyse this reference image and create an editable VRF SLD drawing.';

    if (!ALLOWED_IMAGE_MIMES.has(cleanMime)) {
      res.status(400).json({
        error: 'Unsupported image MIME type. Allowed: PNG, JPG, JPEG, WEBP.',
      });
      return;
    }
    if (!cleanBase64 || cleanBase64.length > MAX_IMAGE_BASE64_CHARS) {
      res.status(400).json({
        error: 'Missing or oversized image payload (max ~4.5 MB image).',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable real Image-to-SLD analysis.',
      });
      return;
    }

    const systemInstruction = `You are a senior Blue Star VRF HVAC engineer analyzing a reference drawing image (hand sketch, SLD diagram, or CAD screenshot) attached in chat.
Your task:
1. Identify all visible:
   - Outdoor Units (ODU): model, HP, dischargeType ("Top Discharge" or "Side Discharge" if visible), count, notes.
   - Indoor Units (IDU): category, model, TR capacity, qty, notes.
   - Equipment quantities and TR capacities.
   - Refrigerant piping & equipment connections: from, to, diameter (if labeled), lengthM (if labeled), notes.
   - Refnet positions: count, position description (e.g., "after ODU-101 main riser"), notes.
   - Labels and dimensions clearly visible on the drawing (put in detectedLabels and detectedDimensions).
2. NEVER invent unreadable TR capacities, hidden pipes, or non-catalog model numbers.
3. Explicitly list every illegible, ambiguous, or missing item inside "unclearItems" so the engineer can confirm or edit it before generation.
4. Set a clear, concise "confirmationPrompt" asking the engineer to confirm or edit the detected details before generating editable objects on the canvas.
5. Propose editable structured CAD actions ("addEquipment", "connectEquipment", "calculateSystem", "validateDrawing") strictly referencing verified models in catalogSummary whenever readable/matched. Use "connectEquipment" to build clean orthogonal refrigerant piping with auto-sized Refnets.
6. Always set requiresConfirmation=true — never assume immediate generation.`;

    const response = await ai.models.generateContent({
      model: AI_MODEL_NAME,
      contents: [
        {
          inlineData: {
            mimeType: cleanMime,
            data: cleanBase64,
          },
        },
        JSON.stringify({
          userRequest: cleanPrompt,
          drawingState: drawingState || {},
          catalogSummary: typeof catalogSummary === 'string' ? catalogSummary.slice(0, 8000) : '',
        }),
      ],
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            confirmationPrompt: { type: Type.STRING },
            requiresConfirmation: { type: Type.BOOLEAN },
            detectedOdus: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  model: { type: Type.STRING },
                  hp: { type: Type.NUMBER },
                  dischargeType: { type: Type.STRING },
                  count: { type: Type.NUMBER },
                  notes: { type: Type.STRING },
                },
              },
            },
            detectedIdus: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  model: { type: Type.STRING },
                  tr: { type: Type.NUMBER },
                  qty: { type: Type.NUMBER },
                  notes: { type: Type.STRING },
                },
              },
            },
            detectedRefnets: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  count: { type: Type.NUMBER },
                  position: { type: Type.STRING },
                  notes: { type: Type.STRING },
                },
              },
            },
            detectedPipes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  from: { type: Type.STRING },
                  to: { type: Type.STRING },
                  diameter: { type: Type.STRING },
                  lengthM: { type: Type.NUMBER },
                  notes: { type: Type.STRING },
                },
              },
            },
            detectedLabels: { type: Type.ARRAY, items: { type: Type.STRING } },
            detectedDimensions: { type: Type.ARRAY, items: { type: Type.STRING } },
            unclearItems: { type: Type.ARRAY, items: { type: Type.STRING } },
            warnings: { type: Type.ARRAY, items: { type: Type.STRING } },
            actions: { type: Type.ARRAY, items: aiActionItemSchema },
          },
          required: ['summary', 'confirmationPrompt', 'requiresConfirmation', 'unclearItems', 'actions'],
        },
      },
    });

    const text = response.text;
    if (!text) {
      res.status(502).json({ error: 'Gemini returned an empty response while analyzing the image.' });
      return;
    }

    const parsed = JSON.parse(text) as Record<string, unknown>;
    res.json({ ...parsed, requiresConfirmation: true });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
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
