import { useState } from 'react';
import { X, Copy, Check, Download, Terminal, Cpu } from 'lucide-react';

interface AgentIntegrationModalProps {
  open: boolean;
  onClose: () => void;
  projectId: string | null;
  onDownloadZip: () => Promise<void>;
  downloading: boolean;
}

export function AgentIntegrationModal({
  open,
  onClose,
  projectId,
  onDownloadZip,
  downloading,
}: AgentIntegrationModalProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!open) return null;

  const mcpHttpUrl = `${window.location.origin}/mcp`;

  const opencodeConfig = `{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "charforge": {
        "type": "local",
        "command": ["node", "./mcp_server/index.mjs"]
      }
    }
  }
}`;

  const antigravityConfig = `{
  "mcpServers": {
    "charforge": {
      "command": "node",
      "args": ["./mcp_server/index.mjs"],
      "env": { "CHARFORGE_WORKSPACE": "." }
    }
  }
}`;

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#12161D] border border-slate-700 p-6 flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              Conectar OpenCode / Google Antigravity & Baixar ZIP
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Arquitetura de economia extrema (&lt; 400 tokens por construção no Blender): scripts <span className="font-mono text-slate-300">bpy</span> e SQLite já vão prontos dentro do pacote.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#0E1117] border border-slate-800">
            <div className="font-semibold text-amber-400">Passo 1 · Baixe e Extraia</div>
            <p className="text-slate-400 mt-1 leading-relaxed">
              Baixe o Workspace ZIP completo contendo <span className="font-mono text-slate-200">charforge.sqlite</span>, texturas, scripts Blender e Skills.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0E1117] border border-slate-800">
            <div className="font-semibold text-amber-400">Passo 2 · Abra no Agente</div>
            <p className="text-slate-400 mt-1 leading-relaxed">
              Abra a pasta extraída no <strong>OpenCode</strong> ou <strong>Google Antigravity</strong>. As Skills e o MCP são detectados automaticamente.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0E1117] border border-slate-800">
            <div className="font-semibold text-amber-400">Passo 3 · Build Local</div>
            <p className="text-slate-400 mt-1 leading-relaxed">
              O agente chama <span className="font-mono text-slate-200">charforge_build_blender</span> ou roda 1 comando CLI e entrega o projeto Godot 4.8.
            </p>
          </div>
        </div>

        {/* 1-command CLI */}
        <div className="p-3.5 rounded-xl bg-[#0E1117] border border-slate-800 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Terminal className="w-4 h-4 text-amber-400" />
              <span>Modo Zero-MCP (1 Comando CLI)</span>
            </div>
            <button
              type="button"
              onClick={() => copyText('cli', 'python run_local_build.py --manifest job_manifest.json --godot')}
              className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-amber-300 cursor-pointer"
            >
              {copiedKey === 'cli' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'cli' ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>
          <code className="text-xs font-mono text-emerald-300 bg-black/40 p-2.5 rounded border border-slate-800/80 overflow-x-auto">
            python run_local_build.py --manifest job_manifest.json --godot
          </code>
        </div>

        {/* Streamable HTTP Endpoint */}
        <div className="p-3.5 rounded-xl bg-[#0E1117] border border-slate-800 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Cpu className="w-4 h-4 text-amber-400" />
              <span>Endpoint MCP Streamable HTTP (3 Ferramentas Enxutas)</span>
            </div>
            <button
              type="button"
              onClick={() => copyText('url', mcpHttpUrl)}
              className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-amber-300 cursor-pointer"
            >
              {copiedKey === 'url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'url' ? 'Copiado' : 'Copiar URL'}</span>
            </button>
          </div>
          <code className="text-xs font-mono text-sky-300 bg-black/40 p-2.5 rounded border border-slate-800/80">
            POST {mcpHttpUrl}
          </code>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-[#0E1117] border border-slate-800 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
              <span>opencode.jsonc (OpenCode)</span>
              <button
                type="button"
                onClick={() => copyText('oc', opencodeConfig)}
                className="text-slate-400 hover:text-amber-300 cursor-pointer"
              >
                {copiedKey === 'oc' ? 'Copiado' : 'Copiar'}
              </button>
            </div>
            <pre className="text-[11px] font-mono text-slate-400 overflow-x-auto leading-relaxed">
              {opencodeConfig}
            </pre>
          </div>
          <div className="p-3 rounded-xl bg-[#0E1117] border border-slate-800 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
              <span>mcp_config.json (Google Antigravity)</span>
              <button
                type="button"
                onClick={() => copyText('ag', antigravityConfig)}
                className="text-slate-400 hover:text-amber-300 cursor-pointer"
              >
                {copiedKey === 'ag' ? 'Copiado' : 'Copiar'}
              </button>
            </div>
            <pre className="text-[11px] font-mono text-slate-400 overflow-x-auto leading-relaxed">
              {antigravityConfig}
            </pre>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm cursor-pointer"
          >
            Fechar
          </button>
          <button
            type="button"
            disabled={!projectId || downloading}
            onClick={onDownloadZip}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{downloading ? 'Empacotando Workspace...' : 'Baixar Workspace Completo (.zip)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
