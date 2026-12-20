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
import { generateMorphologyFromPromptAndImage } from './server/services/morphologyService.ts';
import {
  fetchAndCacheMakeHumanThumb,
  fetchAndParseMakeHumanAsset,
  getCachedMakeHumanTexture,
  matchMakeHumanAssetsFromImage,
  probeBasemeshBatch,
  searchMakeHumanCatalog,
  type MakeHumanAssetSlot,
} from './server/services/makehumanAssetsService.ts';
import {
  fetchAndCacheMakeHumanPoseBvh,
  fetchAndCacheMakeHumanPoseThumb,
  searchMakeHumanPoses,
  type MakeHumanPoseCategory,
} from './server/services/makehumanPosesService.ts';
import {
  clampMorphologyParams,
  DEFAULT_FACIAL_EXPRESSIONS,
  deriveMorphologyFromProportions,
} from './src/utils/morphologyDefaults.ts';
import type {
  AccessoryRecord,
  MorphologyPresetRecord,
  OutfitKitRecord,
  ProjectRecord,
  StyleFamily,
} from './src/types/character.ts';

const ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 12 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      const err = new Error(
        `Formato inválido (${file.mimetype}). Envie apenas PNG, JPEG ou WEBP.`
      ) as Error & { status?: number };
      err.status = 400;
      cb(err);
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

  // Prevent browser/proxy caching of API responses (avoids stale HTML interstitials)
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  const cachedBlender = await detectLocalBlender();

  // Streamable HTTP MCP Endpoint (3 lean tools)
  app.post('/mcp', async (req, res) => {
    await handleMcpHttpRequest(req, res);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, blender: cachedBlender });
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

  app.get('/api/morphology-presets', (_req, res) => {
    res.json(Repository.listMorphologyPresets());
  });

  app.post('/api/morphology-presets', (req, res) => {
    try {
      const name = String(req.body?.name || '').trim().slice(0, 80);
      if (!name) {
        res.status(400).json({ error: 'Nome do esquema de deformação obrigatório.' });
        return;
      }
      const styleFamily = String(req.body?.style_family || 'noir_graphic') as StyleFamily;
      const description = String(req.body?.description || 'Esquema personalizado salvo no estúdio.').slice(0, 280);
      const params = clampMorphologyParams(req.body?.params || {});
      const sculptDeltas = req.body?.sculpt_deltas && typeof req.body.sculpt_deltas === 'object'
        ? req.body.sculpt_deltas
        : {};
      const sourcePrompt = String(req.body?.source_prompt || '').slice(0, 400);

      const preset: MorphologyPresetRecord = {
        id: `mp_${Date.now()}`,
        name,
        style_family: styleFamily,
        description,
        params_json: JSON.stringify(params),
        sculpt_deltas_json: JSON.stringify(sculptDeltas),
        source_prompt: sourcePrompt,
        is_builtin: 0,
        created_at: new Date().toISOString(),
      };
      Repository.upsertMorphologyPreset(preset);
      res.json(preset);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete('/api/morphology-presets/:id', (req, res) => {
    const existing = Repository.getMorphologyPreset(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Esquema não encontrado.' });
      return;
    }
    if (existing.is_builtin) {
      res.status(400).json({ error: 'Esquemas nativos não podem ser excluídos.' });
      return;
    }
    Repository.deleteMorphologyPreset(req.params.id);
    res.json({ ok: true, deletedId: req.params.id });
  });

  app.get('/api/projects', (_req, res) => {
    res.json(Repository.listProjectsWithSummary());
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

  app.post('/api/projects/import-blueprint', (req, res) => {
    try {
      const body = req.body || {};
      const now = new Date().toISOString();
      const projectId = `proj_${Date.now()}`;
      const rawName = String(body.name || 'Personagem Importado (MD)').trim().slice(0, 80);
      const validArtStyles = new Set([
        'realistic',
        'eastern_anime',
        'western_cartoon',
        'noir_comic',
        'chibi_stylized',
      ]);
      const artStyle = validArtStyles.has(String(body.art_style || ''))
        ? String(body.art_style)
        : 'noir_comic';
      const shaderId = String(body.target_shader_id || 'noir_wolf_among_us');
      const targetEngine = String(body.target_engine || 'godot_4_8').slice(0, 40);

      const project: ProjectRecord = {
        id: projectId,
        name: rawName || 'Personagem Importado (MD)',
        art_style: artStyle as ProjectRecord['art_style'],
        target_shader_id: shaderId as ProjectRecord['target_shader_id'],
        target_engine: targetEngine,
        created_at: now,
      };
      Repository.createProject(project);

      const validFamilies = new Set(['noir_graphic', 'realistic', 'cartoon_stylized', 'anime']);
      const styleFamily = (
        validFamilies.has(String(body.style_family || ''))
          ? String(body.style_family)
          : 'noir_graphic'
      ) as StyleFamily;
      const params = clampMorphologyParams(body.morphology_params || {});
      const expressions = {
        ...DEFAULT_FACIAL_EXPRESSIONS,
        ...(body.facial_expressions && typeof body.facial_expressions === 'object'
          ? body.facial_expressions
          : {}),
      };
      const sculptDeltas =
        body.sculpt_deltas && typeof body.sculpt_deltas === 'object' ? body.sculpt_deltas : {};

      Repository.upsertProjectMorphology({
        project_id: projectId,
        style_family: styleFamily,
        params_json: JSON.stringify(params),
        expressions_json: JSON.stringify(expressions),
        sculpt_deltas_json: JSON.stringify(sculptDeltas),
        updated_at: now,
      });

      const validAccCategories = new Set([
        'headgear',
        'eyewear',
        'weapon',
        'bag',
        'cape',
        'jewelry',
        'holster',
      ]);
      const incomingAccessories = Array.isArray(body.project_accessories)
        ? body.project_accessories
        : [];
      const enabledAccessoryIds: string[] = [];
      const accessoryColors: Record<string, { primary?: string; secondary?: string }> = {};
      const accessoryRecords: AccessoryRecord[] = [];

      incomingAccessories.slice(0, 32).forEach((acc: Record<string, unknown>, idx: number) => {
        const name = String(acc?.name || `Acessório ${idx + 1}`).trim().slice(0, 80);
        if (!name) return;
        const accId = `acc_${projectId}_${idx}`;
        const rawCat = String(acc?.category || 'weapon');
        const category = (
          validAccCategories.has(rawCat) ? rawCat : 'weapon'
        ) as AccessoryRecord['category'];
        const attachBone = String(acc?.attach_bone || 'RightHand').trim().slice(0, 48) || 'RightHand';
        const primaryHex = typeof acc?.primary_hex === 'string' ? acc.primary_hex : '#D4A359';
        const secondaryHex = typeof acc?.secondary_hex === 'string' ? acc.secondary_hex : '#475569';
        const meshUrl = typeof acc?.mesh_url === 'string' && acc.mesh_url.trim() ? acc.mesh_url.trim() : undefined;

        accessoryRecords.push({
          id: accId,
          project_id: projectId,
          name,
          category,
          attach_bone: attachBone,
          offset_transform_json: JSON.stringify({
            position: [0, 0, 0],
            rotation: [0, 0, 0],
            scale: [1, 1, 1],
          }),
          views_3_bounds_json: JSON.stringify({
            front: { width: 0.14, height: 0.2, offsetX: 0, offsetY: 0 },
            side: { depth: 0.14, height: 0.2, offsetZ: 0, offsetY: 0 },
            back: { width: 0.14, height: 0.2, detailNotes: 'Importado via ficha MD' },
          }),
          mesh_config_json: JSON.stringify({
            primary_hex: primaryHex,
            secondary_hex: secondaryHex,
            ...(meshUrl ? { mesh_url: meshUrl } : {}),
          }),
        });

        if (acc?.enabled !== false) {
          enabledAccessoryIds.push(accId);
        }
        accessoryColors[accId] = { primary: primaryHex, secondary: secondaryHex };
      });

      if (accessoryRecords.length > 0) {
        Repository.replaceAccessories(projectId, accessoryRecords);
      }

      Repository.replaceRigAnimations(projectId, buildDefaultRigAnimations(projectId));

      const rawStudio = body.studio_state && typeof body.studio_state === 'object' ? body.studio_state : {};
      const studioStatePayload = {
        activeStage: 4,
        equippedMhAssets: Array.isArray(rawStudio.equippedMhAssets) ? rawStudio.equippedMhAssets : [],
        selectedKitIndex: Number.isFinite(Number(rawStudio.selectedKitIndex))
          ? Math.max(0, Math.floor(Number(rawStudio.selectedKitIndex)))
          : 0,
        kitGarmentColors:
          rawStudio.kitGarmentColors && typeof rawStudio.kitGarmentColors === 'object'
            ? rawStudio.kitGarmentColors
            : {},
        enabledAccessoryIds,
        accessoryColors,
        shaderUniforms: rawStudio.shaderUniforms || undefined,
        sceneLight: rawStudio.sceneLight || undefined,
        lightingMood: rawStudio.lightingMood || 'studio',
        viewportBrightness:
          typeof rawStudio.viewportBrightness === 'number' ? rawStudio.viewportBrightness : 1.12,
        activeClip: rawStudio.activeClip || 'Idle_Breathing',
        activeBvhNid: rawStudio.activeBvhNid ?? null,
        activeBvhName: rawStudio.activeBvhName ?? null,
        exportAnimationIds: Array.isArray(rawStudio.exportAnimationIds)
          ? rawStudio.exportAnimationIds
          : undefined,
        lastExportedAt: rawStudio.lastExportedAt ?? null,
        concludedAt: now,
      };

      Repository.upsertProjectStudioState({
        project_id: projectId,
        state_json: JSON.stringify(studioStatePayload),
        updated_at: now,
      });

      res.json(Repository.getProjectFullState(projectId));
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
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

  app.patch('/api/projects/:id', (req, res) => {
    const existing = Repository.getProject(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Projeto não encontrado.' });
      return;
    }
    const name = String(req.body?.name || '').trim().slice(0, 80);
    if (!name) {
      res.status(400).json({ error: 'Nome do projeto obrigatório.' });
      return;
    }
    Repository.updateProjectName(req.params.id, name);
    res.json(Repository.getProjectFullState(req.params.id));
  });

  app.post('/api/projects/:id/duplicate', (req, res) => {
    const customName = typeof req.body?.name === 'string' ? req.body.name.trim() : undefined;
    const duplicated = Repository.duplicateProject(req.params.id, customName);
    if (!duplicated) {
      res.status(404).json({ error: 'Projeto não encontrado.' });
      return;
    }
    res.json(duplicated);
  });

  app.delete('/api/projects/:id', (req, res) => {
    const existing = Repository.getProject(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Projeto não encontrado.' });
      return;
    }
    Repository.deleteProject(req.params.id);
    res.json({ ok: true, projects: Repository.listProjectsWithSummary() });
  });

  app.put('/api/projects/:id/studio-state', (req, res) => {
    const existing = Repository.getProject(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Projeto não encontrado.' });
      return;
    }
    const now = new Date().toISOString();
    const state = req.body?.state && typeof req.body.state === 'object' ? req.body.state : {};
    if (typeof req.body?.target_shader_id === 'string' && req.body.target_shader_id.trim()) {
      Repository.updateProjectShader(req.params.id, req.body.target_shader_id.trim());
    }
    if (req.body?.morphology && typeof req.body.morphology === 'object') {
      const m = req.body.morphology;
      const sf = String(m.style_family || 'noir_graphic') as StyleFamily;
      const mp = clampMorphologyParams(m.params || {});
      const expr = m.expressions || DEFAULT_FACIAL_EXPRESSIONS;
      const deltas = m.sculpt_deltas && typeof m.sculpt_deltas === 'object' ? m.sculpt_deltas : {};
      Repository.upsertProjectMorphology({
        project_id: req.params.id,
        style_family: sf,
        params_json: JSON.stringify(mp),
        expressions_json: JSON.stringify(expr),
        sculpt_deltas_json: JSON.stringify(deltas),
        updated_at: now,
      });
    }

    Repository.upsertProjectStudioState({
      project_id: req.params.id,
      state_json: JSON.stringify(state),
      updated_at: now,
    });
    res.json({
      ok: true,
      updated_at: now,
      projects: Repository.listProjectsWithSummary(),
    });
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

        // Save all uploaded files first
        const baseFilename = sanitizeFilename(baseFile.originalname, 'base_sheet');
        const baseAbsPath = path.join(uploadDir, baseFilename);
        fs.writeFileSync(baseAbsPath, baseFile.buffer);
        const baseRelPath = `data/uploads/${projectId}/${baseFilename}`;

        const savedKits = kitFiles.map((kf, i) => {
          const kitIndex = i + 1;
          const kfName = sanitizeFilename(kf.originalname, `kit_${kitIndex}`);
          const kfAbsPath = path.join(uploadDir, kfName);
          fs.writeFileSync(kfAbsPath, kf.buffer);
          return {
            kitIndex,
            mimeType: kf.mimetype,
            absPath: kfAbsPath,
            relPath: `data/uploads/${projectId}/${kfName}`,
          };
        });

        let savedAcc: { mimeType: string; absPath: string; relPath: string } | null = null;
        if (accFile) {
          const accName = sanitizeFilename(accFile.originalname, 'accessories_sheet');
          const accAbsPath = path.join(uploadDir, accName);
          fs.writeFileSync(accAbsPath, accFile.buffer);
          savedAcc = {
            mimeType: accFile.mimetype,
            absPath: accAbsPath,
            relPath: `data/uploads/${projectId}/${accName}`,
          };
        }

        // Run all Gemini Vision scans in parallel to avoid proxy timeouts
        const [baseScan, kitScans, accScan] = await Promise.all([
          scanBaseCharacterSheet(baseAbsPath, baseFile.mimetype),
          Promise.all(savedKits.map((sk) => scanOutfitKitSheet(sk.absPath, sk.mimeType, sk.kitIndex))),
          savedAcc ? scanAccessoriesSheet(savedAcc.absPath, savedAcc.mimeType) : Promise.resolve(null),
        ]);

        // Persist base sheet & proportions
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

        const scanPropRecord = {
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
        };
        Repository.upsertScanProportions(scanPropRecord);

        // Initialize organic morphology from scanned sheet proportions
        const derivedMorph = deriveMorphologyFromProportions(baseScan.art_style, scanPropRecord);
        Repository.upsertProjectMorphology({
          project_id: projectId,
          style_family: derivedMorph.style_family,
          params_json: JSON.stringify(derivedMorph.params),
          expressions_json: JSON.stringify(DEFAULT_FACIAL_EXPRESSIONS),
          sculpt_deltas_json: '{}',
          updated_at: new Date().toISOString(),
        });

        // Persist outfit kits
        for (let i = 0; i < savedKits.length; i++) {
          const sk = savedKits[i];
          const kitScan = kitScans[i];
          const sheetId = `sheet_${projectId}_kit_${sk.kitIndex}`;
          Repository.upsertSourceSheet({
            id: sheetId,
            project_id: projectId,
            sheet_type: 'outfit_kit',
            kit_index: sk.kitIndex,
            label: `Kit ${sk.kitIndex} — ${kitScan.kit_name}`,
            file_path: sk.relPath,
            detected_views_json: JSON.stringify(kitScan.detected_views),
            neutral_bg_hex: kitScan.neutral_bg_hex,
          });

          const kitRecord: OutfitKitRecord = {
            id: `kit_${projectId}_${sk.kitIndex}`,
            project_id: projectId,
            kit_number: sk.kitIndex,
            kit_name: kitScan.kit_name,
            sheet_id: sheetId,
            garments_json: JSON.stringify(kitScan.garments),
            mesh_config_json: JSON.stringify({ dataTransferWeights: true, maskCoveredBodyFaces: true }),
          };
          Repository.upsertOutfitKit(kitRecord);
        }

        // Persist accessories
        if (savedAcc && accScan) {
          Repository.upsertSourceSheet({
            id: `sheet_${projectId}_acc`,
            project_id: projectId,
            sheet_type: 'accessories',
            kit_index: 0,
            label: 'Folha de Acessórios (3 Vistas + Encaixe)',
            file_path: savedAcc.relPath,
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

        // Populate default 7 Rig Animations
        Repository.replaceRigAnimations(projectId, buildDefaultRigAnimations(projectId));

        res.json(Repository.getProjectFullState(projectId));
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        res.status(500).json({ error: message });
      }
    }
  );

  app.put('/api/projects/:id/morphology', (req, res) => {
    const existing = Repository.getProject(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Projeto não encontrado.' });
      return;
    }
    const styleFamily = String(req.body?.style_family || 'noir_graphic') as StyleFamily;
    const params = clampMorphologyParams(req.body?.params || {});
    const expressions = req.body?.expressions || DEFAULT_FACIAL_EXPRESSIONS;
    const sculptDeltas =
      req.body?.sculpt_deltas && typeof req.body.sculpt_deltas === 'object'
        ? req.body.sculpt_deltas
        : {};

    Repository.upsertProjectMorphology({
      project_id: req.params.id,
      style_family: styleFamily,
      params_json: JSON.stringify(params),
      expressions_json: JSON.stringify(expressions),
      sculpt_deltas_json: JSON.stringify(sculptDeltas),
      updated_at: new Date().toISOString(),
    });
    res.json(Repository.getProjectFullState(req.params.id));
  });

  app.post(
    '/api/projects/:id/morphology/generate',
    upload.single('referenceImage'),
    async (req, res) => {
      req.setTimeout(90_000);
      res.setTimeout(90_000);
      try {
        const projectId = req.params.id;
        const existing = Repository.getProject(projectId);
        if (!existing) {
          res.status(404).json({ error: 'Projeto não encontrado.' });
          return;
        }

        const prompt = String(req.body?.prompt || '').trim();
        const styleFamilyHint = String(req.body?.style_family || '').trim() || undefined;
        const saveAsPreset = req.body?.save_as_preset === 'true' || req.body?.save_as_preset === true;
        const imageFile = req.file;

        if (!prompt && !imageFile) {
          res.status(400).json({
            error: 'Envie um prompt de descrição, uma imagem de referência ou ambos.',
          });
          return;
        }

        const libraryPresets = Repository.listMorphologyPresets();
        const generated = await generateMorphologyFromPromptAndImage({
          prompt,
          styleFamilyHint,
          imageBuffer: imageFile?.buffer,
          imageMimeType: imageFile?.mimetype,
          libraryPresets,
        });

        Repository.upsertProjectMorphology({
          project_id: projectId,
          style_family: generated.style_family,
          params_json: JSON.stringify(generated.params),
          expressions_json: JSON.stringify(generated.expressions),
          sculpt_deltas_json: '{}',
          updated_at: new Date().toISOString(),
        });

        let savedPreset: MorphologyPresetRecord | null = null;
        if (saveAsPreset) {
          savedPreset = Repository.upsertMorphologyPreset({
            id: `mp_${Date.now()}`,
            name: generated.preset_name,
            style_family: generated.style_family,
            description: generated.notes || prompt || 'Gerado por IA',
            params_json: JSON.stringify(generated.params),
            sculpt_deltas_json: '{}',
            source_prompt: prompt,
            is_builtin: 0,
            created_at: new Date().toISOString(),
          });
        }

        res.json({
          projectState: Repository.getProjectFullState(projectId),
          generated,
          savedPreset,
        });
      } catch (err: unknown) {
        res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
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

  // MakeHuman Community Clothes & Hair Catalog Search, Cached Proxy & Gemini Vision Matcher
  app.get('/api/makehuman-assets/search', (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      const slot = String(req.query.slot || 'all').trim() as MakeHumanAssetSlot | 'all';
      const cc0Only = req.query.cc0Only === 'true' || req.query.cc0Only === '1';
      const limit = Math.max(1, Math.min(80, Number(req.query.limit || 24)));
      const result = searchMakeHumanCatalog({ q, slot, cc0Only, limit });
      res.json(result);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/makehuman-assets/probe-basemesh', async (req, res) => {
    try {
      const rawNids = Array.isArray(req.body?.nids) ? req.body.nids : [];
      const nids = rawNids.map((n: unknown) => Number(n)).filter((n: number) => Number.isInteger(n) && n > 0);
      const results = await probeBasemeshBatch(nids);
      res.json({ results });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/makehuman-assets/thumb/:nid', async (req, res) => {
    try {
      const nid = Number(req.params.nid);
      if (!Number.isInteger(nid) || nid <= 0) {
        res.status(400).json({ error: 'ID de asset inválido.' });
        return;
      }
      const thumb = await fetchAndCacheMakeHumanThumb(nid);
      if (!thumb) {
        res.status(404).json({ error: 'Thumbnail não encontrada.' });
        return;
      }
      res.setHeader('Content-Type', thumb.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(thumb.buffer);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/makehuman-assets/mesh/:nid', async (req, res) => {
    try {
      const nid = Number(req.params.nid);
      if (!Number.isInteger(nid) || nid <= 0) {
        res.status(400).json({ error: 'ID de asset inválido.' });
        return;
      }
      const parsed = await fetchAndParseMakeHumanAsset(nid);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.json(parsed);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/makehuman-assets/texture/:nid', async (req, res) => {
    try {
      const nid = Number(req.params.nid);
      if (!Number.isInteger(nid) || nid <= 0) {
        res.status(400).json({ error: 'ID de asset inválido.' });
        return;
      }
      let tex = getCachedMakeHumanTexture(nid);
      if (!tex) {
        await fetchAndParseMakeHumanAsset(nid);
        tex = getCachedMakeHumanTexture(nid);
      }
      if (!tex) {
        res.status(404).json({ error: 'Textura não disponível para este asset.' });
        return;
      }
      res.setHeader('Content-Type', tex.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(tex.buffer);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/makehuman-assets/match-image', upload.single('referenceImage'), async (req, res) => {
    try {
      const prompt = String(req.body?.prompt || '').trim();
      const projectId = String(req.body?.projectId || '').trim();
      const cc0Only = req.body?.cc0Only === 'true' || req.body?.cc0Only === true;

      let imageBuffer: Buffer | undefined = req.file?.buffer;
      let imageMimeType: string | undefined = req.file?.mimetype;

      // If no direct file was uploaded, automatically read the project's base or outfit sheet!
      if (!imageBuffer && projectId) {
        const state = Repository.getProjectFullState(projectId);
        const preferredSheet =
          state?.sheets.find((s) => s.sheet_type === 'outfit_kit') ||
          state?.sheets.find((s) => s.sheet_type === 'base');
        if (preferredSheet?.file_path) {
          const uploadsRoot = path.resolve(process.cwd(), 'data/uploads');
          const abs = path.resolve(process.cwd(), preferredSheet.file_path);
          if (abs.startsWith(uploadsRoot) && fs.existsSync(abs)) {
            imageBuffer = fs.readFileSync(abs);
            const ext = path.extname(abs).toLowerCase();
            imageMimeType =
              ext === '.jpg' || ext === '.jpeg'
                ? 'image/jpeg'
                : ext === '.webp'
                  ? 'image/webp'
                  : 'image/png';
          }
        }
      }

      if (!imageBuffer && !prompt) {
        res.status(400).json({
          error: 'Envie uma imagem de referência, carregue uma folha no projeto ou escreva uma descrição.',
        });
        return;
      }

      const matched = await matchMakeHumanAssetsFromImage({
        imageBuffer,
        imageMimeType,
        prompt,
        cc0Only,
      });
      res.json(matched);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // MakeHuman Community BVH Poses & Animations Search + Cached Proxy
  app.get('/api/makehuman-poses/search', (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      const category = String(req.query.category || 'all').trim() as MakeHumanPoseCategory;
      const cc0Only = req.query.cc0Only === 'true' || req.query.cc0Only === '1';
      const limit = Math.max(1, Math.min(80, Number(req.query.limit || 28)));
      res.json(searchMakeHumanPoses({ q, category, cc0Only, limit }));
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/makehuman-poses/thumb/:nid', async (req, res) => {
    try {
      const nid = Number(req.params.nid);
      if (!Number.isInteger(nid) || nid <= 0) {
        res.status(400).json({ error: 'ID de pose inválido.' });
        return;
      }
      const thumb = await fetchAndCacheMakeHumanPoseThumb(nid);
      if (!thumb) {
        res.status(404).json({ error: 'Thumbnail não encontrada.' });
        return;
      }
      res.setHeader('Content-Type', thumb.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(thumb.buffer);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/makehuman-poses/bvh/:nid', async (req, res) => {
    try {
      const nid = Number(req.params.nid);
      if (!Number.isInteger(nid) || nid <= 0) {
        res.status(400).json({ error: 'ID de pose inválido.' });
        return;
      }
      const data = await fetchAndCacheMakeHumanPoseBvh(nid);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.json(data);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Ensure unknown /api/* routes return JSON instead of SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Rota da API não encontrada.' });
  });

  // Always return JSON for Express/Multer errors on API routes
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/mcp')) {
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : (err as { code?: string })?.code === 'LIMIT_FILE_SIZE'
            ? 413
            : 500;
      const message = err instanceof Error ? err.message : String(err);
      res.status(status).json({ error: message });
      return;
    }
    next(err);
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
