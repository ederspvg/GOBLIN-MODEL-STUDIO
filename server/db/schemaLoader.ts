import fs from 'fs';
import path from 'path';
import initSqlJs, { type Database } from 'sql.js';
import type { SchemasJsonFile } from '../../src/types/character.ts';
import { BUILTIN_SHADER_PRESETS, BUILTIN_TEXTURE_PRESETS } from './seedData.ts';

let dbInstance: Database | null = null;
let resolvedDbPath = '';
let cachedSchema: SchemasJsonFile | null = null;

export function getSchemasConfig(): SchemasJsonFile {
  if (cachedSchema) return cachedSchema;
  const schemaPath = path.resolve(process.cwd(), 'schemas.json');
  const raw = fs.readFileSync(schemaPath, 'utf-8');
  const parsed = JSON.parse(raw) as SchemasJsonFile;
  if (!parsed || !Array.isArray(parsed.tables) || !parsed.databaseFile) {
    throw new Error('schemas.json inválido: campos version, databaseFile e tables são obrigatórios.');
  }
  cachedSchema = parsed;
  return parsed;
}

export function getDatabaseFilePath(): string {
  if (!resolvedDbPath) {
    const schema = getSchemasConfig();
    resolvedDbPath = path.resolve(process.cwd(), schema.databaseFile);
  }
  return resolvedDbPath;
}

export function buildCreateTableDDL(schema: SchemasJsonFile): string[] {
  const statements: string[] = [];
  for (const table of schema.tables) {
    const colDefs = table.columns.map((col) => {
      const parts = [`"${col.name}"`, col.type];
      if (col.primaryKey) parts.push('PRIMARY KEY');
      if (col.notNull) parts.push('NOT NULL');
      if (col.default !== undefined) parts.push(`DEFAULT ${col.default}`);
      if (col.references) parts.push(`REFERENCES ${col.references}`);
      return parts.join(' ');
    });
    statements.push(`CREATE TABLE IF NOT EXISTS "${table.name}" (\n  ${colDefs.join(',\n  ')}\n);`);
  }
  return statements;
}

export async function initDatabase(): Promise<Database> {
  if (dbInstance) return dbInstance;

  const schema = getSchemasConfig();
  const dbFilePath = getDatabaseFilePath();
  fs.mkdirSync(path.dirname(dbFilePath), { recursive: true });
  fs.mkdirSync(path.resolve(process.cwd(), 'data/uploads'), { recursive: true });
  fs.mkdirSync(path.resolve(process.cwd(), 'data/textures'), { recursive: true });
  fs.mkdirSync(path.resolve(process.cwd(), 'data/exports'), { recursive: true });

  const SQL = await initSqlJs();
  if (fs.existsSync(dbFilePath)) {
    const fileBuffer = fs.readFileSync(dbFilePath);
    dbInstance = new SQL.Database(fileBuffer);
  } else {
    dbInstance = new SQL.Database();
  }

  dbInstance.run('PRAGMA foreign_keys = ON;');
  const ddlStatements = buildCreateTableDDL(schema);
  for (const stmt of ddlStatements) {
    dbInstance.run(stmt);
  }

  seedBuiltins(dbInstance);
  persistDatabase();
  return dbInstance;
}

function seedBuiltins(db: Database): void {
  const shaderStmt = db.prepare(
    `INSERT OR IGNORE INTO shader_presets (id, name, category, description, uniforms_json, glsl_vertex, glsl_fragment, godot_gdshader, is_builtin)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const s of BUILTIN_SHADER_PRESETS) {
    shaderStmt.run([
      s.id,
      s.name,
      s.category,
      s.description,
      s.uniforms_json,
      s.glsl_vertex,
      s.glsl_fragment,
      s.godot_gdshader,
      s.is_builtin,
    ]);
  }
  shaderStmt.free();

  const texStmt = db.prepare(
    `INSERT OR IGNORE INTO texture_presets (id, name, style_tag, prompt_modifier, maps_required_json, resolution_px)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  for (const t of BUILTIN_TEXTURE_PRESETS) {
    texStmt.run([
      t.id,
      t.name,
      t.style_tag,
      t.prompt_modifier,
      t.maps_required_json,
      t.resolution_px,
    ]);
  }
  texStmt.free();
}

export function persistDatabase(): void {
  if (!dbInstance) return;
  const dbFilePath = getDatabaseFilePath();
  const data = dbInstance.export();
  fs.writeFileSync(dbFilePath, Buffer.from(data));
}

export function getDb(): Database {
  if (!dbInstance) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return dbInstance;
}
