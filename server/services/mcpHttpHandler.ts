import fs from 'fs';
import path from 'path';
import type { Request, Response } from 'express';
import { Repository } from '../db/repository.ts';
import { detectLocalBlender, runLocalBlenderPipeline } from './blenderBridge.ts';

interface JsonRpcRequest {
  jsonrpc: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

const LEAN_MCP_TOOLS = [
  {
    name: 'charforge_status',
    description: 'Check local Blender status and list available CharForge/Goblin projects.',
    inputSchema: {
      type: 'object',
      properties: {
        workspace_dir: { type: 'string', description: 'Optional workspace path' },
      },
    },
  },
  {
    name: 'charforge_build_blender',
    description: 'Build rigged 3D model, outfit kits, accessories, and Godot 4.8 assets in Blender.',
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
    description: 'Read only the last 20 filtered Error/Traceback lines from logs/blender_build.log.',
    inputSchema: {
      type: 'object',
      properties: {
        log_file: { type: 'string' },
      },
    },
  },
];

export async function handleMcpHttpRequest(req: Request, res: Response): Promise<void> {
  const configuredToken = process.env.MCP_AUTH_TOKEN?.trim();
  if (configuredToken) {
    const authHeader = req.headers.authorization || '';
    if (authHeader !== `Bearer ${configuredToken}`) {
      res.status(401).json({ error: 'Unauthorized MCP Bearer Token' });
      return;
    }
  }

  const body = req.body as JsonRpcRequest;
  if (!body || body.jsonrpc !== '2.0' || !body.method) {
    res.status(400).json({
      jsonrpc: '2.0',
      id: body?.id ?? null,
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 Request' },
    });
    return;
  }

  const id = body.id ?? null;

  if (body.method === 'initialize') {
    res.json({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'charforge-goblin-mcp', version: '1.1.0' },
      },
    });
    return;
  }

  if (body.method === 'notifications/initialized') {
    res.status(204).end();
    return;
  }

  if (body.method === 'tools/list') {
    res.json({
      jsonrpc: '2.0',
      id,
      result: { tools: LEAN_MCP_TOOLS },
    });
    return;
  }

  if (body.method === 'tools/call') {
    const params = body.params || {};
    const toolName = String(params.name || '');
    const args = (params.arguments || {}) as Record<string, unknown>;

    if (toolName === 'charforge_status') {
      const blender = await detectLocalBlender();
      const projects = Repository.listProjects().map((p) => {
        const st = Repository.getProjectFullState(p.id);
        return {
          id: p.id,
          name: p.name,
          style: p.art_style,
          kits_count: st?.outfitKits.length ?? 0,
          accessories_count: st?.accessories.length ?? 0,
        };
      });
      res.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                blender_found: blender.found,
                blender_version: blender.version,
                projects,
              }),
            },
          ],
        },
      });
      return;
    }

    if (toolName === 'charforge_build_blender') {
      const projects = Repository.listProjects();
      const projectId = String(args.project_id || projects[0]?.id || '');
      const state = projectId ? Repository.getProjectFullState(projectId) : null;
      if (!state) {
        res.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify({ ok: false, error: 'Project not found' }) }],
          },
        });
        return;
      }

      const manifestPath = path.resolve(process.cwd(), 'data/exports', `${projectId}_manifest.json`);
      fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
      fs.writeFileSync(
        manifestPath,
        JSON.stringify({
          project_id: state.project.id,
          name: state.project.name,
          shader_id: args.shader_id || state.project.target_shader_id,
          export_godot: args.export_godot !== false,
          render_preview: Boolean(args.render_preview),
        }),
        'utf-8'
      );

      const buildRes = await runLocalBlenderPipeline(manifestPath);
      res.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                ok: buildRes.ok,
                duration_sec: buildRes.durationSec,
                glb_path: `output/godot_4_8_project/models/${state.project.id}_rigged.glb`,
                blend_path: `output/${state.project.id}.blend`,
                godot_dir: 'output/godot_4_8_project',
                warnings_count: 0,
                log_file: buildRes.logFile,
                ...(buildRes.error ? { hint: buildRes.error } : {}),
              }),
            },
          ],
        },
      });
      return;
    }

    if (toolName === 'charforge_inspect_error') {
      const requested = String(args.log_file || 'logs/blender_build.log');
      const resolved = path.resolve(process.cwd(), requested);
      const logsRoot = path.resolve(process.cwd(), 'logs');
      if (!resolved.startsWith(logsRoot) || !fs.existsSync(resolved)) {
        res.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: 'Log file not found inside logs/.' }],
          },
        });
        return;
      }
      const lines = fs
        .readFileSync(resolved, 'utf-8')
        .split('\n')
        .filter((l) => /error|traceback|exception|warning/i.test(l) || l.trim().length > 0)
        .slice(-20);
      res.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: lines.join('\n') }],
        },
      });
      return;
    }

    res.json({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Unknown tool: ${toolName}` },
    });
    return;
  }

  res.json({
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${body.method}` },
  });
}
