import { getDb, getSchemasConfig, persistDatabase } from './schemaLoader.ts';
import type {
  AccessoryRecord,
  ExportBundleRecord,
  GeneratedTextureRecord,
  MorphologyPresetRecord,
  OutfitKitRecord,
  ProjectFullState,
  ProjectMorphologyRecord,
  ProjectRecord,
  RigAnimationRecord,
  ScanProportionsRecord,
  ShaderPresetRecord,
  SourceSheetRecord,
  TexturePresetRecord,
} from '../../src/types/character.ts';

function queryAll<T>(sql: string, params: (string | number | null)[] = []): T[] {
  const db = getDb();
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as unknown as T);
  }
  stmt.free();
  return rows;
}

function queryOne<T>(sql: string, params: (string | number | null)[] = []): T | null {
  const rows = queryAll<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

function execute(sql: string, params: (string | number | null)[] = []): void {
  const db = getDb();
  const stmt = db.prepare(sql);
  stmt.run(params);
  stmt.free();
  persistDatabase();
}

export const Repository = {
  listProjects(): ProjectRecord[] {
    return queryAll<ProjectRecord>('SELECT * FROM projects ORDER BY created_at DESC');
  },

  getProject(id: string): ProjectRecord | null {
    return queryOne<ProjectRecord>('SELECT * FROM projects WHERE id = ?', [id]);
  },

  createProject(project: ProjectRecord): ProjectRecord {
    execute(
      `INSERT INTO projects (id, name, art_style, target_shader_id, target_engine, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        project.id,
        project.name,
        project.art_style,
        project.target_shader_id,
        project.target_engine,
        project.created_at,
      ]
    );
    return project;
  },

  updateProjectShader(projectId: string, shaderId: string): void {
    execute('UPDATE projects SET target_shader_id = ? WHERE id = ?', [shaderId, projectId]);
  },

  updateProjectStyle(projectId: string, artStyle: string): void {
    execute('UPDATE projects SET art_style = ? WHERE id = ?', [artStyle, projectId]);
  },

  updateProjectName(projectId: string, name: string): void {
    execute('UPDATE projects SET name = ? WHERE id = ?', [name, projectId]);
  },

  deleteProject(projectId: string): void {
    execute('DELETE FROM projects WHERE id = ?', [projectId]);
  },

  upsertSourceSheet(sheet: SourceSheetRecord): void {
    execute(
      `INSERT OR REPLACE INTO source_sheets
       (id, project_id, sheet_type, kit_index, label, file_path, detected_views_json, neutral_bg_hex)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sheet.id,
        sheet.project_id,
        sheet.sheet_type,
        sheet.kit_index,
        sheet.label,
        sheet.file_path,
        sheet.detected_views_json,
        sheet.neutral_bg_hex,
      ]
    );
  },

  upsertScanProportions(prop: ScanProportionsRecord): void {
    execute('DELETE FROM scan_proportions WHERE project_id = ?', [prop.project_id]);
    execute(
      `INSERT INTO scan_proportions
       (id, project_id, head_to_body_ratio, total_height_m, shoulder_width_ratio, chest_depth_ratio,
        waist_width_ratio, hip_width_ratio, arm_length_ratio, leg_length_ratio, hand_scale, foot_scale,
        muscle_volume, body_fat_volume, silhouette_profile_json, facial_landmarks_json, underwear_spec_json, ai_description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        prop.id,
        prop.project_id,
        prop.head_to_body_ratio,
        prop.total_height_m,
        prop.shoulder_width_ratio,
        prop.chest_depth_ratio,
        prop.waist_width_ratio,
        prop.hip_width_ratio,
        prop.arm_length_ratio,
        prop.leg_length_ratio,
        prop.hand_scale,
        prop.foot_scale,
        prop.muscle_volume,
        prop.body_fat_volume,
        prop.silhouette_profile_json,
        prop.facial_landmarks_json,
        prop.underwear_spec_json,
        prop.ai_description,
      ]
    );
  },

  upsertOutfitKit(kit: OutfitKitRecord): void {
    execute(
      `INSERT OR REPLACE INTO outfit_kits
       (id, project_id, kit_number, kit_name, sheet_id, garments_json, mesh_config_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        kit.id,
        kit.project_id,
        kit.kit_number,
        kit.kit_name,
        kit.sheet_id,
        kit.garments_json,
        kit.mesh_config_json,
      ]
    );
  },

  replaceAccessories(projectId: string, accessories: AccessoryRecord[]): void {
    execute('DELETE FROM accessories WHERE project_id = ?', [projectId]);
    for (const acc of accessories) {
      execute(
        `INSERT INTO accessories
         (id, project_id, name, category, attach_bone, offset_transform_json, views_3_bounds_json, mesh_config_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          acc.id,
          acc.project_id,
          acc.name,
          acc.category,
          acc.attach_bone,
          acc.offset_transform_json,
          acc.views_3_bounds_json,
          acc.mesh_config_json,
        ]
      );
    }
  },

  insertGeneratedTexture(tex: GeneratedTextureRecord): void {
    execute(
      `INSERT OR REPLACE INTO generated_textures
       (id, project_id, target_type, target_ref_id, preset_id, albedo_path, normal_path, roughness_path, ink_line_path, prompt_used)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tex.id,
        tex.project_id,
        tex.target_type,
        tex.target_ref_id,
        tex.preset_id,
        tex.albedo_path,
        tex.normal_path,
        tex.roughness_path,
        tex.ink_line_path,
        tex.prompt_used,
      ]
    );
  },

  replaceRigAnimations(projectId: string, clips: RigAnimationRecord[]): void {
    execute('DELETE FROM rig_animations WHERE project_id = ?', [projectId]);
    for (const clip of clips) {
      execute(
        `INSERT INTO rig_animations
         (id, project_id, clip_name, duration_sec, fps, looping, keyframes_json)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          clip.id,
          clip.project_id,
          clip.clip_name,
          clip.duration_sec,
          clip.fps,
          clip.looping,
          clip.keyframes_json,
        ]
      );
    }
  },

  insertExportBundle(bundle: ExportBundleRecord): void {
    execute(
      `INSERT INTO export_bundles
       (id, project_id, target_engine, execution_mode, bundle_zip_path, manifest_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        bundle.id,
        bundle.project_id,
        bundle.target_engine,
        bundle.execution_mode,
        bundle.bundle_zip_path,
        bundle.manifest_json,
        bundle.created_at,
      ]
    );
  },

  listShaderPresets(): ShaderPresetRecord[] {
    return queryAll<ShaderPresetRecord>('SELECT * FROM shader_presets ORDER BY is_builtin DESC, name ASC');
  },

  listTexturePresets(): TexturePresetRecord[] {
    return queryAll<TexturePresetRecord>('SELECT * FROM texture_presets ORDER BY name ASC');
  },

  getTexturePreset(id: string): TexturePresetRecord | null {
    return queryOne<TexturePresetRecord>('SELECT * FROM texture_presets WHERE id = ?', [id]);
  },

  listMorphologyPresets(): MorphologyPresetRecord[] {
    return queryAll<MorphologyPresetRecord>(
      'SELECT * FROM morphology_presets ORDER BY is_builtin DESC, created_at DESC'
    );
  },

  getMorphologyPreset(id: string): MorphologyPresetRecord | null {
    return queryOne<MorphologyPresetRecord>('SELECT * FROM morphology_presets WHERE id = ?', [id]);
  },

  upsertMorphologyPreset(preset: MorphologyPresetRecord): MorphologyPresetRecord {
    execute(
      `INSERT OR REPLACE INTO morphology_presets
       (id, name, style_family, description, params_json, sculpt_deltas_json, source_prompt, is_builtin, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        preset.id,
        preset.name,
        preset.style_family,
        preset.description,
        preset.params_json,
        preset.sculpt_deltas_json,
        preset.source_prompt,
        preset.is_builtin,
        preset.created_at,
      ]
    );
    return preset;
  },

  deleteMorphologyPreset(id: string): void {
    execute('DELETE FROM morphology_presets WHERE id = ? AND is_builtin = 0', [id]);
  },

  getProjectMorphology(projectId: string): ProjectMorphologyRecord | null {
    return queryOne<ProjectMorphologyRecord>(
      'SELECT * FROM project_morphology WHERE project_id = ? LIMIT 1',
      [projectId]
    );
  },

  upsertProjectMorphology(record: ProjectMorphologyRecord): ProjectMorphologyRecord {
    execute(
      `INSERT OR REPLACE INTO project_morphology
       (project_id, style_family, params_json, expressions_json, sculpt_deltas_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        record.project_id,
        record.style_family,
        record.params_json,
        record.expressions_json,
        record.sculpt_deltas_json,
        record.updated_at,
      ]
    );
    return record;
  },

  getProjectFullState(projectId: string): ProjectFullState | null {
    const project = this.getProject(projectId);
    if (!project) return null;

    const sheets = queryAll<SourceSheetRecord>(
      'SELECT * FROM source_sheets WHERE project_id = ? ORDER BY sheet_type ASC, kit_index ASC',
      [projectId]
    );
    const proportions = queryOne<ScanProportionsRecord>(
      'SELECT * FROM scan_proportions WHERE project_id = ? LIMIT 1',
      [projectId]
    );
    const morphology = this.getProjectMorphology(projectId);
    const textures = queryAll<GeneratedTextureRecord>(
      'SELECT * FROM generated_textures WHERE project_id = ?',
      [projectId]
    );
    const outfitKits = queryAll<OutfitKitRecord>(
      'SELECT * FROM outfit_kits WHERE project_id = ? ORDER BY kit_number ASC',
      [projectId]
    );
    const accessories = queryAll<AccessoryRecord>(
      'SELECT * FROM accessories WHERE project_id = ?',
      [projectId]
    );
    const animations = queryAll<RigAnimationRecord>(
      'SELECT * FROM rig_animations WHERE project_id = ?',
      [projectId]
    );
    const exports = queryAll<ExportBundleRecord>(
      'SELECT * FROM export_bundles WHERE project_id = ? ORDER BY created_at DESC',
      [projectId]
    );

    return {
      project,
      sheets,
      proportions,
      morphology,
      textures,
      outfitKits,
      accessories,
      animations,
      exports,
    };
  },

  inspectTable(tableName: string, limit = 50): { table: string; rows: Record<string, unknown>[] } {
    const schema = getSchemasConfig();
    const valid = schema.tables.some((t) => t.name === tableName);
    if (!valid) {
      throw new Error(`Tabela desconhecida no schemas.json: ${tableName}`);
    }
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    const rows = queryAll<Record<string, unknown>>(
      `SELECT * FROM "${tableName}" LIMIT ?`,
      [safeLimit]
    );
    return { table: tableName, rows };
  },
};
