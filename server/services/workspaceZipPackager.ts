import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { Repository } from '../db/repository.ts';
import { getDatabaseFilePath, getSchemasConfig, persistDatabase } from '../db/schemaLoader.ts';
import {
  ANTIGRAVITY_MCP_CONFIG_CONTENT,
  BUILD_UNIX_SH,
  BUILD_WINDOWS_BAT,
  MCP_SERVER_INDEX_MJS,
  MCP_SERVER_PACKAGE_JSON,
  OPENCODE_JSONC_CONTENT,
  README_QUICKSTART_MD,
  RUN_LOCAL_BUILD_PY,
  SKILL_MD_CONTENT,
} from '../templates/agent_bundle/templates.ts';
import {
  buildGodotTresMaterial,
  buildGodotTscn,
  CHARACTER_RIG_CONTROLLER_GD,
  OUTLINE_INVERTED_HULL_GDSHADER,
} from '../templates/godot_4_8/templates.ts';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'character'
  );
}

export async function createWorkspaceZipBundle(
  projectId: string,
  options?: { glbRiggedBase64?: string; glbShowcaseBase64?: string }
): Promise<{
  bundleId: string;
  zipFileName: string;
  zipAbsPath: string;
  manifest: Record<string, unknown>;
}> {
  const state = Repository.getProjectFullState(projectId);
  if (!state) {
    throw new Error(`Projeto ${projectId} não encontrado.`);
  }

  persistDatabase();

  const slug = slugify(state.project.name);
  const rootFolder = `charforge_workspace_${slug}`;
  const zip = new JSZip();
  const root = zip.folder(rootFolder)!;

  const shaders = Repository.listShaderPresets();
  const activeShaderId = state.project.target_shader_id || 'noir_wolf_among_us';

  let parsedMorphParams: Record<string, unknown> = {};
  try {
    parsedMorphParams = JSON.parse(state.morphology?.params_json || '{}');
  } catch {
    parsedMorphParams = {};
  }
  const eyeShapePreset =
    typeof parsedMorphParams.eye_shape_preset === 'string'
      ? parsedMorphParams.eye_shape_preset
      : 'default';

  const manifest = {
    version: '1.2.0',
    project_id: state.project.id,
    slug,
    character_name: state.project.name,
    art_style: state.project.art_style,
    shader_id: activeShaderId,
    target_engine: 'godot_4_8',
    sqlite_path: 'data/charforge.sqlite',
    eye_shape_preset: eyeShapePreset,
    eye_shape_targets_path: 'data/mpfb2_eye_shape_targets.json',
    kits_count: state.outfitKits.length,
    accessories_count: state.accessories.length,
    export_godot: true,
    created_at: new Date().toISOString(),
  };

  // Root files
  root.file('README_AGENT_QUICKSTART.md', README_QUICKSTART_MD);
  root.file('job_manifest.json', JSON.stringify(manifest, null, 2));
  root.file('run_local_build.py', RUN_LOCAL_BUILD_PY, { unixPermissions: '755' });
  root.file('build_windows.bat', BUILD_WINDOWS_BAT);
  root.file('build_unix.sh', BUILD_UNIX_SH, { unixPermissions: '755' });
  root.file('opencode.jsonc', OPENCODE_JSONC_CONTENT);
  root.file('mcp_config.json', ANTIGRAVITY_MCP_CONFIG_CONTENT);

  // Agent Skills (Antigravity + OpenCode)
  root.file('.agents/skills/charforge-blender/SKILL.md', SKILL_MD_CONTENT);
  root.file('.opencode/skills/charforge-blender/SKILL.md', SKILL_MD_CONTENT);

  // Lean stdio MCP Server
  root.file('mcp_server/package.json', MCP_SERVER_PACKAGE_JSON);
  root.file('mcp_server/index.mjs', MCP_SERVER_INDEX_MJS, { unixPermissions: '755' });

  // SQLite + schemas.json + MakeHuman eye shape targets metadata
  const dbPath = getDatabaseFilePath();
  if (fs.existsSync(dbPath)) {
    root.file('data/charforge.sqlite', fs.readFileSync(dbPath));
  }
  root.file('data/schemas.json', JSON.stringify(getSchemasConfig(), null, 2));
  root.file(
    'data/mpfb2_eye_shape_targets.json',
    JSON.stringify(
      {
        source: 'MakeHuman Official CC0 targets (makehuman/data/targets/eyes)',
        license: 'CC0 1.0 Universal',
        preset: eyeShapePreset,
        studio_params: {
          eye_opening: Number(parsedMorphParams.eye_opening ?? 0),
          eye_upper_lid: Number(parsedMorphParams.eye_upper_lid ?? 0),
          eye_lower_lid: Number(parsedMorphParams.eye_lower_lid ?? 0),
          eye_outer_corner: Number(parsedMorphParams.eye_outer_corner ?? 0),
          eye_inner_corner: Number(parsedMorphParams.eye_inner_corner ?? 0),
          eye_epicanthus: Number(parsedMorphParams.eye_epicanthus ?? 0),
          eye_fold_height: Number(parsedMorphParams.eye_fold_height ?? 0),
          eye_fold_shape: Number(parsedMorphParams.eye_fold_shape ?? 0),
          eye_depth: Number(parsedMorphParams.eye_depth ?? 0),
          eye_bags: Number(parsedMorphParams.eye_bags ?? 0),
          eye_vertical_pos: Number(parsedMorphParams.eye_vertical_pos ?? 0),
          eye_spacing: Number(parsedMorphParams.eye_spacing ?? 1),
          eye_size: Number(parsedMorphParams.eye_size ?? 1),
          eye_tilt: Number(parsedMorphParams.eye_tilt ?? 0.05),
        },
      },
      null,
      2
    )
  );

  // Source Sheets
  for (const sheet of state.sheets) {
    const absSheet = path.resolve(process.cwd(), sheet.file_path);
    if (fs.existsSync(absSheet)) {
      root.file(`source_sheets/${path.basename(absSheet)}`, fs.readFileSync(absSheet));
    }
  }

  // Textures
  let firstAlbedoName = 'albedo.png';
  for (const tex of state.textures) {
    const paths = [tex.albedo_path, tex.normal_path, tex.roughness_path, tex.ink_line_path];
    for (const p of paths) {
      if (!p) continue;
      const absTex = path.resolve(process.cwd(), p);
      if (fs.existsSync(absTex)) {
        const bname = path.basename(absTex);
        if (p === tex.albedo_path) firstAlbedoName = bname;
        root.file(`textures/${bname}`, fs.readFileSync(absTex));
      }
    }
  }

  // Blender Pipeline Python scripts
  const blenderScriptsDir = path.resolve(process.cwd(), 'server/templates/blender_scripts');
  if (fs.existsSync(blenderScriptsDir)) {
    for (const pyFile of fs.readdirSync(blenderScriptsDir)) {
      if (pyFile.endsWith('.py')) {
        root.file(
          `blender_pipeline/${pyFile}`,
          fs.readFileSync(path.join(blenderScriptsDir, pyFile), 'utf-8')
        );
      }
    }
  }

  // Godot 4.8 Templates + Ready-to-Use Preview Project in output/godot_4_8_project/
  for (const s of shaders) {
    root.file(`godot_4_8_templates/shaders/${s.id}.gdshader`, s.godot_gdshader);
    root.file(`output/godot_4_8_project/shaders/${s.id}.gdshader`, s.godot_gdshader);
  }
  root.file('godot_4_8_templates/shaders/outline_inverted_hull.gdshader', OUTLINE_INVERTED_HULL_GDSHADER);
  root.file('output/godot_4_8_project/shaders/outline_inverted_hull.gdshader', OUTLINE_INVERTED_HULL_GDSHADER);
  root.file('godot_4_8_templates/scripts/character_rig_controller.gd', CHARACTER_RIG_CONTROLLER_GD);
  root.file('output/godot_4_8_project/scripts/character_rig_controller.gd', CHARACTER_RIG_CONTROLLER_GD);

  // Ready Godot 4.8 scene & material resources
  const tscnContent = buildGodotTscn(
    slug,
    state.outfitKits.length,
    state.accessories.map((a) => ({ name: a.name, attach_bone: a.attach_bone }))
  );
  root.file(`output/godot_4_8_project/scenes/${slug}_base.tscn`, tscnContent);
  root.file(
    `output/godot_4_8_project/materials/${slug}_active_shader.tres`,
    buildGodotTresMaterial(activeShaderId, `textures/${firstAlbedoName}`)
  );

  // Copy textures into godot_4_8_project/textures too
  for (const tex of state.textures) {
    const absTex = path.resolve(process.cwd(), tex.albedo_path);
    if (fs.existsSync(absTex)) {
      root.file(`output/godot_4_8_project/textures/${path.basename(absTex)}`, fs.readFileSync(absTex));
    }
  }

  // Include live WebGL GLB exports when provided by frontend GLTFExporter!
  if (options?.glbRiggedBase64) {
    const buf = Buffer.from(options.glbRiggedBase64, 'base64');
    root.file(`output/godot_4_8_project/models/${slug}_rigged.glb`, buf);
  }
  if (options?.glbShowcaseBase64) {
    const buf = Buffer.from(options.glbShowcaseBase64, 'base64');
    root.file(`output/godot_4_8_project/models/${slug}_showcase_kits.glb`, buf);
  }

  root.file('output/.gitkeep', '');
  root.file('logs/.gitkeep', '');

  const exportsDir = path.resolve(process.cwd(), 'data/exports');
  fs.mkdirSync(exportsDir, { recursive: true });
  const bundleId = `bundle_${projectId}_${Date.now()}`;
  const zipFileName = `${rootFolder}.zip`;
  const zipAbsPath = path.join(exportsDir, `${bundleId}_${zipFileName}`);

  const zipBuffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  fs.writeFileSync(zipAbsPath, zipBuffer);

  Repository.insertExportBundle({
    id: bundleId,
    project_id: projectId,
    target_engine: 'godot_4_8',
    execution_mode: 'hybrid_zip_mcp',
    bundle_zip_path: `data/exports/${bundleId}_${zipFileName}`,
    manifest_json: JSON.stringify(manifest),
    created_at: new Date().toISOString(),
  });

  return {
    bundleId,
    zipFileName,
    zipAbsPath,
    manifest,
  };
}
