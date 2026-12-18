import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';

const execFileAsync = promisify(execFile);

export interface BlenderDetection {
  found: boolean;
  executable: string;
  version: string | null;
}

export async function detectLocalBlender(): Promise<BlenderDetection> {
  const configured = process.env.BLENDER_EXECUTABLE || 'blender';
  try {
    const { stdout } = await execFileAsync(configured, ['--version'], {
      timeout: 4000,
    });
    const firstLine = stdout.split('\n')[0]?.trim() || 'Blender';
    return { found: true, executable: configured, version: firstLine };
  } catch {
    return { found: false, executable: configured, version: null };
  }
}

export async function runLocalBlenderPipeline(
  manifestPath: string
): Promise<{ ok: boolean; durationSec: number; logFile: string; error?: string }> {
  const detection = await detectLocalBlender();
  const logDir = path.resolve(process.cwd(), 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  const logFile = path.join(logDir, 'blender_build.log');

  if (!detection.found) {
    return {
      ok: false,
      durationSec: 0,
      logFile: 'logs/blender_build.log',
      error:
        'Blender executável não encontrado neste ambiente. Baixe o Workspace ZIP e execute localmente com OpenCode / Antigravity ou run_local_build.py.',
    };
  }

  const pipelineScript = path.resolve(
    process.cwd(),
    'server/templates/blender_scripts/run_pipeline.py'
  );
  const start = Date.now();
  try {
    const { stdout, stderr } = await execFileAsync(
      detection.executable,
      ['--background', '--python', pipelineScript, '--', '--manifest', manifestPath],
      { timeout: 120000 }
    );
    fs.writeFileSync(logFile, `${stdout}\n${stderr}`, 'utf-8');
    return {
      ok: true,
      durationSec: Number(((Date.now() - start) / 1000).toFixed(2)),
      logFile: 'logs/blender_build.log',
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    fs.writeFileSync(logFile, message, 'utf-8');
    return {
      ok: false,
      durationSec: Number(((Date.now() - start) / 1000).toFixed(2)),
      logFile: 'logs/blender_build.log',
      error: message.slice(0, 300),
    };
  }
}
