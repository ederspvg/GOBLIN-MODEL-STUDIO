import { useState } from 'react';
import { Upload, Plus, Trash2, ScanSearch, Wand2 } from 'lucide-react';
import type { ProjectFullState } from '../types/character';

interface SheetUploaderProps {
  projectState: ProjectFullState | null;
  onProjectLoaded: (state: ProjectFullState) => void;
  onAdvanceStage: (stage: number) => void;
}

export function SheetUploader({
  projectState,
  onProjectLoaded,
  onAdvanceStage,
}: SheetUploaderProps) {
  const [characterName, setCharacterName] = useState(
    projectState?.project.name || 'Goblin Detetive Noir'
  );
  const [baseFile, setBaseFile] = useState<File | null>(null);
  const [kitFiles, setKitFiles] = useState<File[]>([]);
  const [accFile, setAccFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLoadDemo = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      const res = await fetch('/api/projects/demo', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao criar projeto demo.');
      onProjectLoaded(data);
      onAdvanceStage(2);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setDemoLoading(false);
    }
  };

  const handleScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!baseFile) {
      setError('Selecione a Folha Base (Imagem 1) com roupas de baixo antes de escanear.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      let projectId = projectState?.project.id;
      if (!projectId || characterName.trim() !== projectState?.project.name) {
        const createRes = await fetch('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: characterName.trim() || 'Novo Personagem' }),
        });
        const created = await createRes.json();
        if (!createRes.ok) throw new Error(created.error || 'Falha ao criar projeto.');
        projectId = created.project.id;
      }

      const fd = new FormData();
      fd.append('baseSheet', baseFile);
      for (const kf of kitFiles) {
        fd.append('kitSheets', kf);
      }
      if (accFile) {
        fd.append('accessoriesSheet', accFile);
      }

      const scanRes = await fetch(`/api/projects/${projectId}/scan-sheets`, {
        method: 'POST',
        body: fd,
      });
      const scanned = await scanRes.json();
      if (!scanRes.ok) throw new Error(scanned.error || 'Erro no scanner multimodal.');
      onProjectLoaded(scanned);
      onAdvanceStage(2);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">
            01. Folhas de Referência & Scanner Multimodal
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Envie a folha base em fundo neutro (roupas de baixo), N kits de roupas e a folha de acessórios em 3 vistas.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLoadDemo}
          disabled={demoLoading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium border border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Wand2 className="w-4 h-4 text-amber-400" />
          <span>{demoLoading ? 'Gerando Demo...' : 'Carregar Projeto Demo (Goblin Noir)'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-950/50 border border-red-800/80 text-sm text-red-200">
          {error}
        </div>
      )}

      <form onSubmit={handleScanSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5 max-w-md">
          <label className="text-xs font-medium text-slate-300">Nome do Personagem / Projeto</label>
          <input
            type="text"
            value={characterName}
            onChange={(e) => setCharacterName(e.target.value)}
            required
            className="px-3.5 py-2 rounded-lg bg-[#0E1117] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Card 1: Base Sheet */}
          <div className="p-4 rounded-xl bg-[#12161D] border border-slate-800 flex flex-col gap-3">
            <div>
              <div className="text-xs text-amber-400 font-medium">Imagem 1 · Obrigatória</div>
              <h3 className="text-sm font-semibold text-slate-100 mt-0.5">
                Folha Base (Roupas de Baixo)
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Vistas: frente, lado, costas e topo em fundo neutro uniforme.
              </p>
            </div>
            <label className="mt-auto flex flex-col items-center justify-center gap-2 p-5 rounded-lg border border-dashed border-slate-700 hover:border-amber-500/70 bg-[#0E1117] cursor-pointer transition-colors">
              <Upload className="w-5 h-5 text-slate-400" />
              <span className="text-xs text-slate-300 text-center truncate max-w-full">
                {baseFile ? baseFile.name : 'Selecionar PNG / JPG / WEBP'}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => setBaseFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          {/* Card 2: Outfit Kits 1..N */}
          <div className="p-4 rounded-xl bg-[#12161D] border border-slate-800 flex flex-col gap-3">
            <div>
              <div className="text-xs text-slate-400 font-medium">Imagens 2..N · Kits de Roupas</div>
              <h3 className="text-sm font-semibold text-slate-100 mt-0.5">
                Folhas de Kits ({kitFiles.length} selecionado{kitFiles.length === 1 ? '' : 's'})
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Cada folha gera uma instância comparável lado a lado na Etapa 6.
              </p>
            </div>
            <div className="flex flex-col gap-1.5 max-h-24 overflow-y-auto">
              {kitFiles.map((f, idx) => (
                <div
                  key={`${f.name}_${idx}`}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#0E1117] border border-slate-800 text-xs"
                >
                  <span className="truncate text-slate-200">
                    Kit {idx + 1}: {f.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setKitFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-slate-400 hover:text-red-400 ml-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <label className="mt-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-dashed border-slate-700 hover:border-amber-500/70 bg-[#0E1117] cursor-pointer transition-colors text-xs text-slate-300">
              <Plus className="w-4 h-4" />
              <span>Adicionar Kit de Roupas</span>
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const list = Array.from(e.target.files || []);
                  if (list.length > 0) setKitFiles((prev) => [...prev, ...list]);
                }}
              />
            </label>
          </div>

          {/* Card 3: Accessories Sheet */}
          <div className="p-4 rounded-xl bg-[#12161D] border border-slate-800 flex flex-col gap-3">
            <div>
              <div className="text-xs text-slate-400 font-medium">Imagem 3 · 3 Vistas + Encaixe</div>
              <h3 className="text-sm font-semibold text-slate-100 mt-0.5">
                Folha de Acessórios
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Personagem de frente com todos os itens + cada acessório isolado em frente, lado e costas.
              </p>
            </div>
            <label className="mt-auto flex flex-col items-center justify-center gap-2 p-5 rounded-lg border border-dashed border-slate-700 hover:border-amber-500/70 bg-[#0E1117] cursor-pointer transition-colors">
              <Upload className="w-5 h-5 text-slate-400" />
              <span className="text-xs text-slate-300 text-center truncate max-w-full">
                {accFile ? accFile.name : 'Selecionar Folha de Acessórios'}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => setAccFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <ScanSearch className="w-4 h-4" />
            <span>{loading ? 'Escaneando com Gemini Vision...' : 'Escanear Folhas & Salvar no SQLite'}</span>
          </button>
        </div>
      </form>

      {projectState && projectState.sheets.length > 0 && (
        <div className="border-t border-slate-800 pt-5">
          <h3 className="text-sm font-semibold text-slate-200 mb-3">
            Folhas já gravadas no projeto ativo ({projectState.project.name})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {projectState.sheets.map((s) => (
              <div
                key={s.id}
                className="rounded-lg bg-[#12161D] border border-slate-800 overflow-hidden"
              >
                <div className="h-32 bg-[#0E1117] flex items-center justify-center overflow-hidden">
                  <img
                    src={`/api/files?path=${encodeURIComponent(s.file_path)}`}
                    alt={s.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="p-2.5 text-xs">
                  <div className="font-medium text-slate-200 truncate">{s.label}</div>
                  <div className="text-slate-400 mt-0.5 font-mono">{s.sheet_type}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
