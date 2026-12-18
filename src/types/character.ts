export type ArtStyle =
  | 'realistic'
  | 'eastern_anime'
  | 'western_cartoon'
  | 'noir_comic'
  | 'chibi_stylized';

export type SheetType = 'base' | 'outfit_kit' | 'accessories';

export type ViewName = 'front' | 'side_left' | 'side_right' | 'back' | 'top' | 'three_quarter';

export type ShaderPresetId =
  | 'noir_wolf_among_us'
  | 'anime_cel_shader'
  | 'western_comic_ink'
  | 'stylized_pbr'
  | 'retro_2d_quantized';

export type TexturePresetId =
  | 'noir_wolf_among_us'
  | 'anime_cel'
  | 'western_handpainted'
  | 'realistic_pbr'
  | 'retro_2d_crisp';

export type AnimationClipName =
  | 'T_Pose'
  | 'Idle_Breathing'
  | 'Walk_Cycle'
  | 'Run_Cycle'
  | 'Jump_Action'
  | 'Talk_Gesture'
  | 'Combat_Ready';

export interface DetectedViewBox {
  view: ViewName;
  x: number; // normalized 0..1
  y: number;
  w: number;
  h: number;
  confidence: number;
}

export interface ProjectRecord {
  id: string;
  name: string;
  art_style: ArtStyle;
  target_shader_id: ShaderPresetId;
  target_engine: string;
  created_at: string;
}

export interface SourceSheetRecord {
  id: string;
  project_id: string;
  sheet_type: SheetType;
  kit_index: number;
  label: string;
  file_path: string;
  detected_views_json: string;
  neutral_bg_hex: string;
}

export interface SilhouettePoint {
  heightNorm: number; // 0 (feet) .. 1 (head top)
  widthHalf: number;  // normalized lateral half-width
  depthHalf: number;  // normalized sagittal half-depth
  centerZOffset: number;
}

export interface FacialLandmarks {
  eye_size: number;
  eye_spacing: number;
  jaw_sharpness: number;
  nose_length: number;
  ear_pointiness: number; // great for goblin / fantasy / stylized characters
  brow_ridge: number;
  skin_hex: string;
  hair_hex: string;
  eye_hex: string;
}

export interface UnderwearSpec {
  style: 'briefs' | 'boxers' | 'sport_bra_briefs' | 'tunic_loincloth';
  primary_hex: string;
  secondary_hex: string;
  trim_hex: string;
}

export interface ScanProportionsRecord {
  id: string;
  project_id: string;
  head_to_body_ratio: number;
  total_height_m: number;
  shoulder_width_ratio: number;
  chest_depth_ratio: number;
  waist_width_ratio: number;
  hip_width_ratio: number;
  arm_length_ratio: number;
  leg_length_ratio: number;
  hand_scale: number;
  foot_scale: number;
  muscle_volume: number;
  body_fat_volume: number;
  silhouette_profile_json: string;
  facial_landmarks_json: string;
  underwear_spec_json: string;
  ai_description: string;
}

export interface ShaderUniformsConfig {
  bands: number;
  outlineThickness: number;
  outlineColor: string;
  shadowTint: string;
  rimIntensity: number;
  rimColor: string;
  hatchDensity: number;
  hatchStrength: number;
  halftoneScale: number;
  quantizeSteps: number;
  specularStrength: number;
}

export interface ShaderPresetRecord {
  id: ShaderPresetId;
  name: string;
  category: string;
  description: string;
  uniforms_json: string;
  glsl_vertex: string;
  glsl_fragment: string;
  godot_gdshader: string;
  is_builtin: number;
}

export interface TexturePresetRecord {
  id: TexturePresetId;
  name: string;
  style_tag: string;
  prompt_modifier: string;
  maps_required_json: string;
  resolution_px: number;
}

export interface GeneratedTextureRecord {
  id: string;
  project_id: string;
  target_type: 'character_base' | 'outfit_kit' | 'accessory';
  target_ref_id: string;
  preset_id: string;
  albedo_path: string;
  normal_path: string | null;
  roughness_path: string | null;
  ink_line_path: string | null;
  prompt_used: string;
}

export interface GarmentPiece {
  id: string;
  name: string;
  slot: 'torso' | 'outerwear' | 'legs' | 'footwear' | 'gloves' | 'belt' | 'headwear';
  fit: 'tight' | 'regular' | 'oversized' | 'flared';
  primary_hex: string;
  secondary_hex: string;
  material: 'cloth' | 'leather' | 'denim' | 'metal' | 'silk' | 'wool';
  thickness_mm: number;
  fold_intensity: number;
  length_ratio: number;
  collar_style?: 'none' | 'lapel' | 'hood' | 'turtleneck' | 'v_neck';
}

export interface OutfitKitRecord {
  id: string;
  project_id: string;
  kit_number: number;
  kit_name: string;
  sheet_id: string;
  garments_json: string;
  mesh_config_json: string;
}

export interface AccessoryBounds3Views {
  front: { width: number; height: number; offsetX: number; offsetY: number };
  side: { depth: number; height: number; offsetZ: number; offsetY: number };
  back: { width: number; height: number; detailNotes: string };
}

export interface AccessoryRecord {
  id: string;
  project_id: string;
  name: string;
  category: 'headgear' | 'eyewear' | 'weapon' | 'bag' | 'cape' | 'jewelry' | 'holster';
  attach_bone: string;
  offset_transform_json: string;
  views_3_bounds_json: string;
  mesh_config_json: string;
}

export interface RigAnimationRecord {
  id: string;
  project_id: string;
  clip_name: AnimationClipName;
  duration_sec: number;
  fps: number;
  looping: number;
  keyframes_json: string;
}

export interface ExportBundleRecord {
  id: string;
  project_id: string;
  target_engine: string;
  execution_mode: string;
  bundle_zip_path: string;
  manifest_json: string;
  created_at: string;
}

export interface ProjectFullState {
  project: ProjectRecord;
  sheets: SourceSheetRecord[];
  proportions: ScanProportionsRecord | null;
  textures: GeneratedTextureRecord[];
  outfitKits: OutfitKitRecord[];
  accessories: AccessoryRecord[];
  animations: RigAnimationRecord[];
  exports: ExportBundleRecord[];
}

export interface SchemaColumnDef {
  name: string;
  type: string;
  primaryKey?: boolean;
  notNull?: boolean;
  default?: string;
  references?: string;
}

export interface SchemaTableDef {
  name: string;
  columns: SchemaColumnDef[];
}

export interface SchemasJsonFile {
  version: string;
  databaseFile: string;
  tables: SchemaTableDef[];
}
