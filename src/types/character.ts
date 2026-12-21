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

export type AnimationCategory =
  | 'locomotion'
  | 'stealth_acrobatics'
  | 'climbing'
  | 'water_diving'
  | 'melee_combat'
  | 'stylish_poses'
  | 'firearms'
  | 'melee_weapons'
  | 'vehicles'
  | 'equipment';

export type AnimationClipName =
  // Locomoção & Fuga
  | 'T_Pose'
  | 'Idle_Breathing'
  | 'Walk_Cycle'
  | 'Walk_Feminine_Catwalk'
  | 'Run_Cycle'
  | 'Sprint_Panic_Flee'
  | 'Exhausted_Injured_Walk'
  | 'Turn_Look_Behind'
  // Furtividade, Agachar, Saltos & Acrobacia
  | 'Crouch_Idle'
  | 'Crouch_Walk'
  | 'Prone_Crawl'
  | 'Jump_Action'
  | 'Running_Vault'
  | 'Combat_Roll'
  | 'Hard_Landing'
  // Escalada & Travessia
  | 'Climb_Ladder'
  | 'Climb_Wall_Ledge'
  | 'Ledge_Hang_Shimmy'
  | 'Ledge_Pull_Up'
  // Água, Lagos & Túneis Alagados
  | 'Swim_Surface_Freestyle'
  | 'Swim_Tread_Water'
  | 'Dive_Underwater_Swim'
  | 'Dive_Plunge_Entry'
  // Combate Corpo a Corpo & Luta
  | 'Combat_Ready'
  | 'Melee_Punch_Combo'
  | 'Melee_Roundhouse_Kick'
  | 'Melee_Uppercut_Finisher'
  | 'Melee_Spinning_Back_Kick'
  | 'Combat_Block_Guard'
  | 'Combat_Dodge_Step'
  | 'Combat_Taunt_Challenge'
  // Poses Estilo JoJo & Fashion / Vitória
  | 'Pose_JoJo_Menacing'
  | 'Pose_JoJo_Hand_Face'
  | 'Pose_JoJo_Back_Arch'
  | 'Pose_Fashion_Runway_Hip'
  | 'Pose_Fashion_Vogue_Frame'
  | 'Pose_Fighting_Victory'
  // Armas de Fogo
  | 'Pistol_Aim_Shoot'
  | 'Rifle_Aim_Shoot'
  | 'Weapon_Reload'
  | 'Cover_Peek_Shoot'
  // Armas Brancas
  | 'Blade_Slash_Combo'
  | 'Heavy_Axe_Swing'
  | 'Stealth_Takedown'
  // Pilotagem de Veículos
  | 'Drive_Car_Steer'
  | 'Ride_Motorcycle'
  | 'Pilot_Boat_Helm'
  // Equipamentos, Investigação & Diálogo
  | 'Photo_Camera_Shoot'
  | 'Smartphone_Inspect'
  | 'Flashlight_Search'
  | 'Interact_Pickup_Door'
  | 'Talk_Gesture';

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

export type StyleFamily = 'noir_graphic' | 'realistic' | 'cartoon_stylized' | 'anime';

export type UnderwearStyleId = 'minimal' | 'athletic' | 'none';

export interface SceneLightSettings {
  azimuthDeg: number;       // -180 .. 180 horizontal orbit angle of scene lamp
  elevationDeg: number;     // -15 .. 85 vertical height angle of scene lamp
  intensity: number;        // 0.35 .. 2.20 lamp brightness
  color: string;            // #RRGGBB lamp color
  ambientIntensity: number; // 0.15 .. 0.85 ambient fill lift
  showLampGizmo: boolean;   // show glowing 3D bulb + direction ray in viewport
}

export type HairStyleId =
  // UUH
  | 'swept_messy'
  | 'pixie_asymmetric'
  | 'dreads_bun'
  | 'spiky_brawler'
  | 'wavy_shoulder'
  // Cavaleiros do Zodíaco (Saint Seiya)
  | 'seiya_spiky'
  | 'shiryu_long'
  | 'shun_layered'
  | 'ikki_sharp'
  | 'hyoga_bangs'
  | 'saori_imperial'
  // Yu Yu Hakusho
  | 'yusuke_slick'
  | 'kuwabara_pompadour'
  | 'kurama_flowing'
  | 'hiei_flames'
  | 'botan_ponytail'
  | 'keiko_bob'
  // Cyberpunk & Passarela (Fashion Runway)
  | 'cyber_undercut'
  | 'cyber_bob'
  | 'runway_sleek'
  | 'runway_editorial'
  // Clássicos & Careca
  | 'short_noir'
  | 'long_strands'
  | 'punk_locs'
  | 'bob_gothic'
  | 'bald';

export type CharacterGender = 'male' | 'female';

export type EyeShapePresetId =
  | 'default'
  | 'noir_narrow'
  | 'almond_feline'
  | 'asian_epicanthic'
  | 'round_expressive'
  | 'tired_droopy'
  | 'intense_hooded'
  | 'anime_wide'
  | 'custom';

export interface MorphologyParams {
  // Explicit anatomical gender (Homem / Mulher)
  gender?: CharacterGender;

  // Body proportions (MakeHuman / Conan Exiles style)
  height_m: number;          // 1.35 .. 2.15
  head_scale: number;        // 0.78 .. 1.42
  neck_length: number;       // 0.75 .. 1.35
  neck_thickness: number;    // 0.72 .. 1.40
  shoulder_width: number;    // 0.72 .. 1.42
  chest_volume: number;      // 0.70 .. 1.45
  bust_volume: number;       // 0.00 .. 1.00 (anatomical chest/bust contour)
  waist_width: number;       // 0.65 .. 1.45
  hip_width: number;         // 0.72 .. 1.42
  glute_volume: number;      // 0.65 .. 1.45
  arm_length: number;        // 0.80 .. 1.25
  arm_thickness: number;     // 0.70 .. 1.45
  leg_length: number;        // 0.78 .. 1.28
  leg_thickness: number;     // 0.70 .. 1.45
  hand_scale: number;        // 0.75 .. 1.55
  foot_scale: number;        // 0.75 .. 1.50
  muscle_definition: number; // 0.00 .. 1.00
  body_fat: number;          // 0.00 .. 1.00
  posture_slouch: number;    // -0.5 .. 0.8

  // Head & Facial anatomy
  face_width: number;        // 0.75 .. 1.35
  jaw_width: number;         // 0.65 .. 1.45
  jaw_sharpness: number;     // 0.00 .. 1.00
  chin_length: number;       // 0.65 .. 1.45
  cheekbone_prominence: number; // 0.00 .. 1.00
  cheek_hollow: number;      // 0.00 .. 1.00
  brow_ridge: number;        // 0.00 .. 1.00
  eye_size: number;          // 0.65 .. 1.55
  eye_spacing: number;       // 0.78 .. 1.28
  eye_tilt: number;          // -0.6 .. 0.6
  // Official MakeHuman CC0 eye shape targets (makehuman/data/targets/eyes/*)
  eye_shape_preset?: EyeShapePresetId;
  eye_opening?: number;      // -1.0 .. +1.0 (eye-height1-decr | incr)
  eye_upper_lid?: number;    // -1.0 .. +1.0 (eye-height2-decr | incr)
  eye_lower_lid?: number;    // -1.0 .. +1.0 (eye-height3-decr | incr)
  eye_outer_corner?: number; // -1.0 .. +1.0 (eye-corner1-down | up)
  eye_inner_corner?: number; // -1.0 .. +1.0 (eye-corner2-down | up)
  eye_epicanthus?: number;   // -1.0 .. +1.0 (eye-epicanthus-out | in)
  eye_fold_height?: number;  // -1.0 .. +1.0 (eye-eyefold-down | up)
  eye_fold_shape?: number;   // -1.0 .. +1.0 (eye-eyefold-concave | convex)
  eye_depth?: number;        // -1.0 .. +1.0 (eye-push1-in | out)
  eye_bags?: number;         //  0.0 .. +1.0 (eye-bag-incr + eye-bag-out)
  eye_vertical_pos?: number; // -1.0 .. +1.0 (eye-trans-down | up)
  nose_length: number;       // 0.65 .. 1.48
  nose_width: number;        // 0.65 .. 1.48
  nose_bridge: number;       // 0.00 .. 1.00
  mouth_width: number;       // 0.70 .. 1.35
  lip_fullness: number;      // 0.25 .. 1.45
  ear_size: number;          // 0.65 .. 1.55
  ear_pointiness: number;    // 0.00 .. 1.00

  // Surface, Hair & Pigment
  skin_hex: string;
  hair_hex: string;
  hair_accent_hex: string;
  hair_style: HairStyleId;
  hair_volume: number;       // 0.60 .. 1.50
  eye_left_hex: string;
  eye_right_hex: string;     // allows heterochromia (e.g. Dimitri)
  eye_left_pack?: string;    // e.g. system_eye_materials01
  eye_left_texture?: string; // e.g. brown_dark_eye.png
  eye_right_pack?: string;   // e.g. system_eye_materials02
  eye_right_texture?: string;// e.g. amber_wolf_eye.png
  eye_iris_disc_pct?: number;// 30..72 % of eyeball diameter (default 52% = 245px on 1024²)
  underwear_hex: string;
  underwear_style: UnderwearStyleId;
  facial_scar: number;       // 0.00 .. 1.00 (noir/claw scar accent on face)
  facial_hair: number;       // 0.00 .. 1.00 (stubble / goatee noir shading)
  eyeliner_intensity: number;// 0.00 .. 1.00 (graphic-novel lash & eye framing)
  noir_ink_crevice: number;  // 0.00 .. 1.00 (Wolf Among Us hand-inked cavity shading)
}

export interface FacialExpressionWeights {
  blink: number;         // 0..1
  jaw_open: number;      // 0..1
  smile: number;         // 0..1
  frown_anger: number;   // 0..1
  brow_tension?: number; // 0..1 (focused noir brow furrow without mouth anger)
  surprise: number;      // 0..1
  sneer: number;         // 0..1
}

export type FacialExpressionClipName =
  | 'Blink'
  | 'Frown_Anger'
  | 'Brow_Tension'
  | 'Smile_Ironic'
  | 'Surprise';

export type SculptBrushMode = 'orbit' | 'grab' | 'inflate' | 'carve' | 'smooth' | 'crease';

export interface SculptBrushSettings {
  mode: SculptBrushMode;
  radius: number;   // 0.03 .. 0.25 meters
  strength: number; // 0.05 .. 1.0
  symmetryX: boolean;
}

// Sparse map: partKey -> { vertexIndexStr: [dx, dy, dz] }
export type SculptDeltasMap = Record<string, Record<string, [number, number, number]>>;

export interface MorphologyPresetRecord {
  id: string;
  name: string;
  style_family: StyleFamily;
  description: string;
  params_json: string;
  sculpt_deltas_json: string;
  source_prompt: string;
  is_builtin: number;
  created_at: string;
}

export interface ProjectMorphologyRecord {
  project_id: string;
  style_family: StyleFamily;
  params_json: string;
  expressions_json: string;
  sculpt_deltas_json: string;
  updated_at: string;
}

export interface SavedMakeHumanAssetRef {
  nid: number;
  title: string;
  slot: string;
  license: string;
  tintHex: string;
  useOriginalTexture: boolean;
  thumbUrl?: string;
}

export interface ProjectStudioState {
  activeStage?: number;
  equippedMhAssets: SavedMakeHumanAssetRef[];
  selectedKitIndex: number;
  kitGarmentColors: Record<string, { primary?: string; secondary?: string }>;
  enabledAccessoryIds: string[];
  accessoryColors: Record<string, { primary?: string; secondary?: string }>;
  shaderUniforms?: ShaderUniformsConfig;
  sceneLight?: SceneLightSettings;
  lightingMood?: 'studio' | 'clay' | 'noir_night';
  viewportBrightness?: number;
  activeClip?: AnimationClipName;
  activeBvhNid?: number | null;
  activeBvhName?: string | null;
  exportAnimationIds?: AnimationClipName[];
  lastExportedAt?: string | null;
  concludedAt?: string | null;
}

export interface ProjectStudioStateRecord {
  project_id: string;
  state_json: string;
  updated_at: string;
}

export interface ProjectLibrarySummary extends ProjectRecord {
  gender: CharacterGender | null;
  style_family: StyleFamily | null;
  height_m: number | null;
  equipped_mh_count: number;
  equipped_mh_names: string[];
  accessories_count: number;
  sheets_count: number;
  exports_count: number;
  first_sheet_path: string | null;
  last_saved_at: string | null;
  last_exported_at: string | null;
  concluded_at: string | null;
  has_saved_studio_state: boolean;
}

export interface ProjectFullState {
  project: ProjectRecord;
  sheets: SourceSheetRecord[];
  proportions: ScanProportionsRecord | null;
  morphology: ProjectMorphologyRecord | null;
  studioState: ProjectStudioStateRecord | null;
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
