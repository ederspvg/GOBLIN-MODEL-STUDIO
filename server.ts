import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { initDatabase, getSchemasConfig } from './server/db/schemaLoader.ts';
import { Repository } from './server/db/repository.ts';
import {
  scanAccessoriesSheet,
  scanBaseCharacterSheet,
  scanOutfitKitSheet,
} from './server/services/geminiScanner.ts';
import { generateTextureMapsForProject } from './server/services/textureGenerator.ts';
import { buildDefaultRigAnimations, createDemoGoblinProject } from './server/services/demoSheetGenerator.ts';
import { detectLocalBlender, runLocalBlenderPipeline } from './server/services/blenderBridge.ts';
import { handleMcpHttpRequest } from './server/services/mcpHttpHandler.ts';
import { createWorkspaceZipBundle } from './server/services/workspaceZipPackager.ts';
import type { AccessoryRecord, OutfitKitRecord, ProjectRecord } from './src/types/character.ts';

const ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 12 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      cb(new Error(`Formato inválido (${file.mimetype}). Envie apenas PNG, JPEG ou WEBP.`));
      return;
    }
    cb(null, true);
  },
});

function sanitizeFilename(original: string, fallback: string): string {
  const ext = path.extname(original).toLowerCase();
  const safeExt = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext) ? ext : '.png';
  const base = path.basename(original, ext).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || fallback;
  return `${base}_${Date.now()}${safeExt}`;
}

async function startServer() {
  await initDatabase();

  const app = express();
  app.use(express.json({ limit: '64mb' }));

  // Streamable HTTP MCP Endpoint (3 lean tools)
  app.post('/mcp', async (req, res) => {
    await handleMcpHttpRequest(req, res);
  });

  app.get('/api/health', async (_req, res) => {
    const blender = await detectLocalBlender();
    res.json({ ok: true, blender });
  });

  app.get('/api/schema', (_req, res) => {
    res.json(getSchemasConfig());
  });

  app.get('/api/db/tables/:tableName', (req, res) => {
    try {
      const limit = Number(req.query.limit || 50);
      const result = Repository.inspectTable(req.params.tableName, limit);
      res.json(result);
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/shaders', (_req, res) => {
    res.json(Repository.listShaderPresets());
  });

  app.get('/api/texture-presets', (_req, res) => {
    res.json(Repository.listTexturePresets());
  });

  app.get('/api/projects', (_req, res) => {
    res.json(Repository.listProjects());
  });

  app.post('/api/projects', (req, res) => {
    const name = String(req.body?.name || 'Novo Personagem').trim().slice(0, 80);
    const artStyle = String(req.body?.art_style || 'noir_comic');
    const shaderId = String(req.body?.target_shader_id || 'noir_wolf_among_us');
    const project: ProjectRecord = {
      id: `proj_${Date.now()}`,
      name,
      art_style: artStyle as ProjectRecord['art_style'],
      target_shader_id: shaderId as ProjectRecord['target_shader_id'],
      target_engine: 'godot_4_8',
      created_at: new Date().toISOString(),
    };
    Repository.createProject(project);
    res.json(Repository.getProjectFullState(project.id));
  });

  app.post('/api/projects/demo', async (_req, res) => {
    try {
      const projectId = await createDemoGoblinProject();
      res.json(Repository.getProjectFullState(projectId));
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/projects/:id', (req, res) => {
    const state = Repository.getProjectFullState(req.params.id);
    if (!state) {
      res.status(404).json({ error: 'Projeto não encontrado.' });
      return;
    }
    res.json(state);
  });

  app.patch('/api/projects/:id/shader', (req, res) => {
    const shaderId = String(req.body?.shader_id || '').trim();
    if (!shaderId) {
      res.status(400).json({ error: 'shader_id obrigatório.' });
      return;
    }
    Repository.updateProjectShader(req.params.id, shaderId);
    res.json(Repository.getProjectFullState(req.params.id));
  });

  app.post(
    '/api/projects/:id/scan-sheets',
    upload.fields([
      { name: 'baseSheet', maxCount: 1 },
      { name: 'kitSheets', maxCount: 8 },
      { name: 'accessoriesSheet', maxCount: 1 },
    ]),
    async (req, res) => {
      try {
        const projectId = req.params.id;
        const existing = Repository.getProject(projectId);
        if (!existing) {
          res.status(404).json({ error: 'Projeto não encontrado.' });
          return;
        }

        const files = req.files as Record<string, Express.Multer.File[]> | undefined;
        const baseFile = files?.baseSheet?.[0];
        const kitFiles = files?.kitSheets || [];
        const accFile = files?.accessoriesSheet?.[0];

        if (!baseFile) {
          res.status(400).json({ error: 'A Folha Base (Imagem 1) é obrigatória para o scanner.' });
          return;
        }

        const uploadDir = path.resolve(process.cwd(), 'data/uploads', projectId);
        fs.mkdirSync(uploadDir, { recursive: true });

        // 1. Scan Base Sheet
        const baseFilename = sanitizeFilename(baseFile.originalname, 'base_sheet');
        const baseAbsPath = path.join(uploadDir, baseFilename);
        fs.writeFileSync(baseAbsPath, baseFile.buffer);
        const baseRelPath = `data/uploads/${projectId}/${baseFilename}`;

        const baseScan = await scanBaseCharacterSheet(baseAbsPath, baseFile.mimetype);
        Repository.updateProjectStyle(projectId, baseScan.art_style);
        Repository.upsertSourceSheet({
          id: `sheet_${projectId}_base`,
          project_id: projectId,
          sheet_type: 'base',
          kit_index: 0,
          label: 'Folha Base (Roupas de Baixo)',
          file_path: baseRelPath,
          detected_views_json: JSON.stringify(baseScan.detected_views),
          neutral_bg_hex: baseScan.neutral_bg_hex,
        });

        Repository.upsertScanProportions({
          id: `prop_${projectId}`,
          project_id: projectId,
          head_to_body_ratio: baseScan.head_to_body_ratio,
          total_height_m: baseScan.total_height_m,
          shoulder_width_ratio: baseScan.shoulder_width_ratio,
          chest_depth_ratio: baseScan.chest_depth_ratio,
          waist_width_ratio: baseScan.waist_width_ratio,
          hip_width_ratio: baseScan.hip_width_ratio,
          arm_length_ratio: baseScan.arm_length_ratio,
          leg_length_ratio: baseScan.leg_length_ratio,
          hand_scale: baseScan.hand_scale,
          foot_scale: baseScan.foot_scale,
          muscle_volume: baseScan.muscle_volume,
          body_fat_volume: baseScan.body_fat_volume,
          silhouette_profile_json: JSON.stringify(baseScan.silhouette_profile),
          facial_landmarks_json: JSON.stringify(baseScan.facial_landmarks),
          underwear_spec_json: JSON.stringify(baseScan.underwear_spec),
          ai_description: baseScan.ai_description,
        });

        // 2. Scan N Outfit Kit Sheets
        for (let i = 0; i < kitFiles.length; i++) {
          const kf = kitFiles[i];
          const kitIndex = i + 1;
          const kfName = sanitizeFilename(kf.originalname, `kit_${kitIndex}`);
          const kfAbsPath = path.join(uploadDir, kfName);
          fs.writeFileSync(kfAbsPath, kf.buffer);
          const kfRelPath = `data/uploads/${projectId}/${kfName}`;

          const kitScan = await scanOutfitKitSheet(kfAbsPath, kf.mimetype, kitIndex);
          const sheetId = `sheet_${projectId}_kit_${kitIndex}`;
          Repository.upsertSourceSheet({
            id: sheetId,
            project_id: projectId,
            sheet_type: 'outfit_kit',
            kit_index: kitIndex,
            label: `Kit ${kitIndex} — ${kitScan.kit_name}`,
            file_path: kfRelPath,
            detected_views_json: JSON.stringify(kitScan.detected_views),
            neutral_bg_hex: kitScan.neutral_bg_hex,
          });

          const kitRecord: OutfitKitRecord = {
            id: `kit_${projectId}_${kitIndex}`,
            project_id: projectId,
            kit_number: kitIndex,
            kit_name: kitScan.kit_name,
            sheet_id: sheetId,
            garments_json: JSON.stringify(kitScan.garments),
            mesh_config_json: JSON.stringify({ dataTransferWeights: true, maskCoveredBodyFaces: true }),
          };
          Repository.upsertOutfitKit(kitRecord);
        }

        // 3. Scan Accessories Sheet (3 views + frontal placement)
        if (accFile) {
          const accName = sanitizeFilename(accFile.originalname, 'accessories_sheet');
          const accAbsPath = path.join(uploadDir, accName);
          fs.writeFileSync(accAbsPath, accFile.buffer);
          const accRelPath = `data/uploads/${projectId}/${accName}`;

          const accScan = await scanAccessoriesSheet(accAbsPath, accFile.mimetype);
          Repository.upsertSourceSheet({
            id: `sheet_${projectId}_acc`,
            project_id: projectId,
            sheet_type: 'accessories',
            kit_index: 0,
            label: 'Folha de Acessórios (3 Vistas + Encaixe)',
            file_path: accRelPath,
            detected_views_json: JSON.stringify(accScan.detected_views),
            neutral_bg_hex: accScan.neutral_bg_hex,
          });

          const records: AccessoryRecord[] = accScan.accessories.map((a, idx) => ({
            id: `acc_${projectId}_${idx + 1}`,
            project_id: projectId,
            name: a.name,
            category: a.category,
            attach_bone: a.attach_bone,
            offset_transform_json: JSON.stringify(a.offset_transform),
            views_3_bounds_json: JSON.stringify(a.views_3_bounds),
            mesh_config_json: JSON.stringify({
              primary_hex: a.primary_hex,
              secondary_hex: a.secondary_hex,
              material: a.material,
              shape_archetype: a.shape_archetype,
            }),
          }));
          Repository.replaceAccessories(projectId, records);
        }

        // 4. Populate default 7 Rig Animations
        Repository.replaceRigAnimations(projectId, buildDefaultRigAnimations(projectId));

        res.json(Repository.getProjectFullState(projectId));
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        res.status(500).json({ error: message });
      }
    }
  );

  app.post('/api/projects/:id/textures/generate', async (req, res) => {
    try {
      const state = Repository.getProjectFullState(req.params.id);
      if (!state) {
        res.status(404).json({ error: 'Projeto não encontrado.' });
        return;
      }
      const presetId = String(req.body?.preset_id || 'noir_wolf_among_us');
      const preset = Repository.getTexturePreset(presetId);
      if (!preset) {
        res.status(400).json({ error: `Preset de textura desconhecido: ${presetId}` });
        return;
      }
      const targetType = (req.body?.target_type || 'character_base') as
        | 'character_base'
        | 'outfit_kit'
        | 'accessory';
      const targetRefId = String(req.body?.target_ref_id || state.project.id);
      const customPrompt = req.body?.custom_prompt ? String(req.body.custom_prompt) : undefined;
      const useAiGuidance = req.body?.use_ai_guidance !== false;

      const record = await generateTextureMapsForProject(
        state,
        preset,
        targetType,
        targetRefId,
        customPrompt,
        useAiGuidance
      );
      Repository.insertGeneratedTexture(record);
      res.json(Repository.getProjectFullState(req.params.id));
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/projects/:id/export-zip', async (req, res) => {
    try {
      const { glbRiggedBase64, glbShowcaseBase64 } = req.body || {};
      const bundle = await createWorkspaceZipBundle(req.params.id, {
        glbRiggedBase64,
        glbShowcaseBase64,
      });
      res.json({
        bundleId: bundle.bundleId,
        zipFileName: bundle.zipFileName,
        downloadUrl: `/api/exports/${bundle.bundleId}/download`,
        manifest: bundle.manifest,
      });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/exports/:bundleId/download', (req, res) => {
    const bundleId = String(req.params.bundleId).replace(/[^a-zA-Z0-9_-]/g, '');
    const exportsDir = path.resolve(process.cwd(), 'data/exports');
    if (!fs.existsSync(exportsDir)) {
      res.status(404).json({ error: 'Pacote não encontrado.' });
      return;
    }
    const match = fs.readdirSync(exportsDir).find((f) => f.startsWith(`${bundleId}_`) && f.endsWith('.zip'));
    if (!match) {
      res.status(404).json({ error: 'Arquivo ZIP não encontrado.' });
      return;
    }
    const abs = path.join(exportsDir, match);
    res.download(abs, match.replace(`${bundleId}_`, ''));
  });

  app.post('/api/projects/:id/run-blender', async (req, res) => {
    const state = Repository.getProjectFullState(req.params.id);
    if (!state) {
      res.status(404).json({ error: 'Projeto não encontrado.' });
      return;
    }
    const manifestPath = path.resolve(process.cwd(), 'data/exports', `${state.project.id}_manifest.json`);
    fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({
        project_id: state.project.id,
        shader_id: state.project.target_shader_id,
        export_godot: true,
      }),
      'utf-8'
    );
    const result = await runLocalBlenderPipeline(manifestPath);
    res.json(result);
  });

  // Safe static file serving strictly scoped to data/uploads and data/textures
  app.get('/api/files', (req, res) => {
    const rel = String(req.query.path || '');
    const abs = path.resolve(process.cwd(), rel);
    const uploadsRoot = path.resolve(process.cwd(), 'data/uploads');
    const texturesRoot = path.resolve(process.cwd(), 'data/textures');
    if (
      (!abs.startsWith(uploadsRoot) && !abs.startsWith(texturesRoot)) ||
      !fs.existsSync(abs)
    ) {
      res.status(404).json({ error: 'Arquivo não encontrado.' });
      return;
    }
    res.sendFile(abs);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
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

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Goblin Model Studio server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
