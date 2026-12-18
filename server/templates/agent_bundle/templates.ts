export const SKILL_MD_CONTENT = `---
name: charforge-blender
description: Constroi localmente no Blender o modelo 3D, rig, roupas, acessorios, shaders e pacote Godot 4.8 a partir do CharForge ZIP com gasto minimo de tokens.
---

# CharForge Local Blender Builder

Regras estritas de economia de tokens:
1. NAO leia \`schemas.json\`, arquivos em \`blender_pipeline/\` ou imagens binarias.
2. NAO gere nem reescreva codigo Python \`bpy\` — os scripts ja estao prontos.
3. Se o servidor MCP \`charforge\` estiver ativo, chame apenas \`charforge_build_blender\` e reporte o caminho final de \`output/\`.
4. Sem MCP, execute exatamente 1 comando no terminal na raiz do workspace:
   \`python run_local_build.py --manifest job_manifest.json --godot\`
5. Somente se o build falhar, leia as ultimas 20 linhas de \`logs/blender_build.log\` (ou chame \`charforge_inspect_error\`).
`;

export const OPENCODE_JSONC_CONTENT = `{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "charforge": {
        "type": "local",
        "command": ["node", "./mcp_server/index.mjs"]
      }
    }
  }
}
`;

export const ANTIGRAVITY_MCP_CONFIG_CONTENT = `{
  "mcpServers": {
    "charforge": {
      "command": "node",
      "args": ["./mcp_server/index.mjs"],
      "env": {
        "CHARFORGE_WORKSPACE": "."
      }
    }
  }
}
`;

export const MCP_SERVER_PACKAGE_JSON = `{
  "name": "charforge-local-mcp",
  "version": "1.1.0",
  "type": "module",
  "private": true
}
`;

export const MCP_SERVER_INDEX_MJS = `#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);
const WORKSPACE = path.resolve(process.env.CHARFORGE_WORKSPACE || process.cwd());

const TOOLS = [
  {
    name: 'charforge_status',
    description: 'Check local Blender executable and list character projects in this workspace.',
    inputSchema: {
      type: 'object',
      properties: { workspace_dir: { type: 'string' } },
    },
  },
  {
    name: 'charforge_build_blender',
    description: 'Run local Blender pipeline headlessly and output .blend, .glb, and Godot 4.8 files.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        shader_id: { type: 'string' },
        export_godot: { type: 'boolean' },
        render_preview: { type: 'boolean' },
      },
    },
  },
  {
    name: 'charforge_inspect_error',
    description: 'Return last 20 filtered Error/Traceback lines from logs/blender_build.log.',
    inputSchema: {
      type: 'object',
      properties: { log_file: { type: 'string' } },
    },
  },
];

function resolveBlenderBin() {
  if (process.env.BLENDER_EXECUTABLE) return process.env.BLENDER_EXECUTABLE;
  const candidates = process.platform === 'win32'
    ? [
        'blender',
        'C:\\\\Program Files\\\\Blender Foundation\\\\Blender 4.5\\\\blender.exe',
        'C:\\\\Program Files\\\\Blender Foundation\\\\Blender 5.0\\\\blender.exe',
      ]
    : process.platform === 'darwin'
      ? ['blender', '/Applications/Blender.app/Contents/MacOS/Blender']
      : ['blender', '/usr/bin/blender', '/snap/bin/blender'];
  for (const c of candidates) {
    if (c === 'blender' || fs.existsSync(c)) return c;
  }
  return 'blender';
}

async function detectBlender() {
  const bin = resolveBlenderBin();
  try {
    const { stdout } = await execFileAsync(bin, ['--version'], { timeout: 4000 });
    return { found: true, bin, version: stdout.split('\\n')[0].trim() };
  } catch {
    return { found: false, bin, version: null };
  }
}

function readManifest() {
  const p = path.join(WORKSPACE, 'job_manifest.json');
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

async function handleToolCall(name, args = {}) {
  if (name === 'charforge_status') {
    const blender = await detectBlender();
    const manifest = readManifest();
    return {
      blender_found: blender.found,
      blender_version: blender.version,
      projects: manifest ? [{
        id: manifest.project_id,
        name: manifest.character_name,
        style: manifest.art_style,
        kits_count: manifest.kits_count,
        accessories_count: manifest.accessories_count,
      }] : [],
    };
  }

  if (name === 'charforge_build_blender') {
    const blender = await detectBlender();
    const logDir = path.join(WORKSPACE, 'logs');
    fs.mkdirSync(logDir, { recursive: true });
    const logFile = path.join(logDir, 'blender_build.log');

    if (!blender.found) {
      return { ok: false, error: 'Blender executable not found. Set BLENDER_EXECUTABLE.', log_file: 'logs/blender_build.log' };
    }

    const scriptPath = path.join(WORKSPACE, 'blender_pipeline', 'run_pipeline.py');
    const manifestPath = path.join(WORKSPACE, 'job_manifest.json');
    const cliArgs = ['--background', '--python', scriptPath, '--', '--manifest', manifestPath];
    if (args.shader_id) cliArgs.push('--shader', String(args.shader_id));
    if (args.export_godot !== false) cliArgs.push('--godot');
    if (args.render_preview) cliArgs.push('--render-preview');

    const start = Date.now();
    try {
      const { stdout, stderr } = await execFileAsync(blender.bin, cliArgs, { cwd: WORKSPACE, timeout: 180000 });
      fs.writeFileSync(logFile, stdout + '\\n' + stderr, 'utf-8');
      const m = readManifest();
      const slug = (m?.slug || 'character');
      return {
        ok: true,
        duration_sec: Number(((Date.now() - start) / 1000).toFixed(2)),
        glb_path: \`output/godot_4_8_project/models/\${slug}_rigged.glb\`,
        blend_path: \`output/\${slug}.blend\`,
        godot_dir: 'output/godot_4_8_project',
        warnings_count: 0,
        log_file: 'logs/blender_build.log',
      };
    } catch (err) {
      fs.writeFileSync(logFile, String(err?.stderr || err?.message || err), 'utf-8');
      return { ok: false, duration_sec: Number(((Date.now() - start) / 1000).toFixed(2)), log_file: 'logs/blender_build.log' };
    }
  }

  if (name === 'charforge_inspect_error') {
    const logPath = path.resolve(WORKSPACE, String(args.log_file || 'logs/blender_build.log'));
    if (!logPath.startsWith(WORKSPACE) || !fs.existsSync(logPath)) {
      return { lines: ['Log file not found.'] };
    }
    const lines = fs.readFileSync(logPath, 'utf-8')
      .split('\\n')
      .filter((l) => /error|traceback|exception|warning/i.test(l) || l.trim().length > 0)
      .slice(-20);
    return { lines };
  }

  throw new Error('Unknown tool: ' + name);
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const send = (payload) => process.stdout.write(JSON.stringify(payload) + '\\n');
  if (req.method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id: req.id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'charforge', version: '1.1.0' },
      },
    });
  } else if (req.method === 'tools/list') {
    send({ jsonrpc: '2.0', id: req.id, result: { tools: TOOLS } });
  } else if (req.method === 'tools/call') {
    try {
      const data = await handleToolCall(req.params?.name, req.params?.arguments || {});
      send({ jsonrpc: '2.0', id: req.id, result: { content: [{ type: 'text', text: JSON.stringify(data) }] } });
    } catch (err) {
      send({ jsonrpc: '2.0', id: req.id, error: { code: -32000, message: String(err?.message || err) } });
    }
  }
});
`;

export const RUN_LOCAL_BUILD_PY = `#!/usr/bin/env python3
"""Zero-dependency 1-command local Blender builder for Goblin Model Studio / CharForge."""
import argparse
import json
import os
import platform
import shutil
import subprocess
import sys
import time
from pathlib import Path


def find_blender() -> str | None:
    env_bin = os.environ.get("BLENDER_EXECUTABLE")
    if env_bin and Path(env_bin).exists():
        return env_bin
    on_path = shutil.which("blender")
    if on_path:
        return on_path
    system = platform.system()
    candidates = []
    if system == "Windows":
        for ver in ["5.2", "5.0", "4.5", "4.4", "4.3", "4.2"]:
            candidates.append(rf"C:\\Program Files\\Blender Foundation\\Blender {ver}\\blender.exe")
    elif system == "Darwin":
        candidates.append("/Applications/Blender.app/Contents/MacOS/Blender")
    else:
        candidates.extend(["/usr/bin/blender", "/usr/local/bin/blender", "/snap/bin/blender"])
    for c in candidates:
        if Path(c).exists():
            return c
    return None


def main() -> int:
    parser = argparse.ArgumentParser(description="Build CharForge / Goblin Model Studio character in local Blender")
    parser.add_argument("--manifest", default="job_manifest.json", help="Path to job_manifest.json")
    parser.add_argument("--shader", default=None, help="Override shader preset id")
    parser.add_argument("--godot", action="store_true", help="Export Godot 4.8 project folder")
    parser.add_argument("--render-preview", action="store_true", help="Render PNG preview turntable")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent
    manifest_path = (root / args.manifest).resolve()
    if not manifest_path.exists():
        print(f"ERROR: Manifest not found: {manifest_path}")
        return 1

    blender_bin = find_blender()
    if not blender_bin:
        print("ERROR: Blender not found. Install Blender 4.2+ or set BLENDER_EXECUTABLE.")
        return 2

    logs_dir = root / "logs"
    logs_dir.mkdir(parents=True, exist_ok=True)
    log_file = logs_dir / "blender_build.log"

    pipeline_script = root / "blender_pipeline" / "run_pipeline.py"
    cmd = [blender_bin, "--background", "--python", str(pipeline_script), "--", "--manifest", str(manifest_path)]
    if args.shader:
        cmd.extend(["--shader", args.shader])
    if args.godot:
        cmd.append("--godot")
    if args.render_preview:
        cmd.append("--render-preview")

    t0 = time.time()
    proc = subprocess.run(cmd, cwd=str(root), capture_output=True, text=True, shell=False)
    log_file.write_text((proc.stdout or "") + "\\n" + (proc.stderr or ""), encoding="utf-8")
    elapsed = round(time.time() - t0, 2)

    if proc.returncode != 0:
        print(f"BUILD FAILED ({elapsed}s). Inspect last 20 lines of {log_file}")
        return proc.returncode

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    slug = manifest.get("slug", "character")
    print(f"OK: {manifest.get('character_name')} built in {elapsed}s")
    print(f"BLEND: output/{slug}.blend")
    print(f"GLB:   output/godot_4_8_project/models/{slug}_rigged.glb")
    print("GODOT: output/godot_4_8_project/")
    return 0


if __name__ == "__main__":
    sys.exit(main())
`;

export const BUILD_WINDOWS_BAT = `@echo off
python run_local_build.py --manifest job_manifest.json --godot
pause
`;

export const BUILD_UNIX_SH = `#!/usr/bin/env bash
set -euo pipefail
python3 run_local_build.py --manifest job_manifest.json --godot
`;

export const README_QUICKSTART_MD = `# Goblin Model Studio — Workspace Local do Agente

Este pacote é **100% autossuficiente** para construir o personagem no Blender local e exportar para a **Godot 4.8** com consumo mínimo de tokens.

## Opção 1: Execução Direta (1 Comando)
\`\`\`bash
python run_local_build.py --manifest job_manifest.json --godot
\`\`\`
(No Windows, basta dar duplo-clique em \`build_windows.bat\`.)

## Opção 2: OpenCode / Google Antigravity (Modo Ultra-Enxuto)
1. Extraia este ZIP e abra a pasta no **OpenCode** ou **Google Antigravity**.
2. As Skills em \`.agents/skills/charforge-blender/SKILL.md\` e \`.opencode/skills/charforge-blender/SKILL.md\` e os configs MCP (\`opencode.jsonc\` e \`mcp_config.json\`) são detectados automaticamente.
3. Peça ao agente: *"Construa o personagem no Blender e exporte para Godot 4.8 usando a skill charforge-blender"*.
4. Os arquivos finais estarão em \`output/godot_4_8_project/\`.
`;
