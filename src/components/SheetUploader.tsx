import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload,
  Plus,
  Trash2,
  ScanSearch,
  Pencil,
  Check,
  X,
  FolderPlus,
  FolderOpen,
  FileUp,
  Library,
} from 'lucide-react';
import type { ProjectFullState } from '../types/character';
import { compressImageFile, safeFetchJson } from '../utils/safeFetchJson';

interface SheetUploaderProps {
  projectState: ProjectFullState | null;
  projectCount?: number;
  importingMd?: boolean;
  forceNewMode?: boolean;
  onClearForceNew?: () => void;
  onProjectLoaded: (state: ProjectFullState) => void;
  onProjectDeleted: (deletedId: string) => void;
  onAdvanceStage: (stage: number) => void;
  onOpenLibrary?: () => void;
  onImportMarkdownFile?: (file: File) => void;
}

function useObjectUrl(file: File | null): string | null {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);
  return url;
}

export function SheetUploader({
  projectState,
  projectCount = 0,
  importingMd = false,
  forceNewMode = false,
  onClearForceNew,
  onProjectLoaded,
  onProjectDeleted,
  onAdvanceStage,
  onOpenLibrary,
  onImportMarkdownFile,
}: SheetUploaderProps) {
  const mdInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'active' | 'new'>(projectState ? 'active' : 'new');
  const [newProjectName, setNewProjectName] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [renameValue, setRenameValue] = useState(projectState?.project.name || '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [baseFile, setBaseFile] = useState<File | null>(null);
  const [kitFiles, setKitFiles] = useState<File[]>([]);
  const [accFile, setAccFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const basePreview = useObjectUrl(baseFile);
  const accPreview = useObjectUrl(accFile);

  // Sync mode and rename field whenever the selected project changes
  useEffect(() => {
    if (forceNewMode) {
      setMode('new');
      setEditingName(false);
      setConfirmDelete(false);
      return;
    }
    if (!projectState) {
      setMode('new');
      setRenameValue('');
    } else {
      setMode('active');
      setRenameValue(projectState.project.name);
    }
    setEditingName(false);
    setConfirmDelete(false);
  }, [projectState?.project.id, projectState?.project.name, forceNewMode]);

  const handleRenameSave = async () => {
    if (!projectState) return;
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    setError(null);
    try {
      const data = await safeFetchJson<ProjectFullState>(
        `/api/projects/${projectState.project.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: trimmed }),
        }
      );
      onProjectLoaded(data);
      setEditingName(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDeleteProject = async () => {
    if (!projectState) return;
    setError(null);
    try {
      const id = projectState.project.id;
      await safeFetchJson(`/api/projects/${id}`, { method: 'DELETE' });
      setConfirmDelete(false);
      onProjectDeleted(id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleLoadDemo = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      const data = await safeFetchJson<ProjectFullState>('/api/projects/demo', {
        method: 'POST',
      });
      onClearForceNew?.();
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
    setError(null);

    if (mode === 'new' && !newProjectName.trim()) {
      setError('Digite um nome para o novo personagem antes de escanear.');
      return;
    }

    if (!baseFile) {
      setError('Selecione a Folha Base (Imagem 1) antes de escanear.');
      return;
    }

    setLoading(true);
    try {
      let projectId = projectState?.project.id;
      if (mode === 'new' || !projectId) {
        const created = await safeFetchJson<ProjectFullState>('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: newProjectName.trim() }),
        });
        projectId = created.project.id;
      }

      const [optimizedBase, optimizedKits, optimizedAcc] = await Promise.all([
        compressImageFile(baseFile),
        Promise.all(kitFiles.map((kf) => compressImageFile(kf))),
        accFile ? compressImageFile(accFile) : Promise.resolve(null),
      ]);

      const fd = new FormData();
      fd.append('baseSheet', optimizedBase);
      for (const kf of optimizedKits) {
        fd.append('kitSheets', kf);
      }
      if (optimizedAcc) {
        fd.append('accessoriesSheet', optimizedAcc);
      }

      const scanned = await safeFetchJson<ProjectFullState>(
        `/api/projects/${projectId}/scan-sheets`,
        {
          method: 'POST',
          body: fd,
        }
      );

      setBaseFile(null);
      setKitFiles([]);
      setAccFile(null);
      setNewProjectName('');
      onClearForceNew?.();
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
      {/* Header + Clear Mode Switch */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">
            1. Folhas de Referência
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Envie a folha base do personagem e, se quiser, kits de roupas e acessórios.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto shrink-0">
          {onImportMarkdownFile && (
            <>
              <input
                ref={mdInputRef}
                type="file"
                accept=".md,.markdown,.txt,.json,text/markdown,text/plain"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportMarkdownFile(file);
                  e.currentTarget.value = '';
                }}
              />
              <button
                type="button"
                disabled={importingMd}
                onClick={() => mdInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/50 text-emerald-200 hover:bg-emerald-500/25 text-xs font-medium whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <FileUp className="w-3.5 h-3.5" />
                <span>{importingMd ? 'Recriando...' : 'Recriar de Ficha (.md)'}</span>
              </button>
            </>
          )}
          {onOpenLibrary && projectCount > 0 && (
            <button
              type="button"
              onClick={onOpenLibrary}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#12161D] border border-slate-700 hover:border-amber-500/60 text-slate-200 hover:text-amber-200 text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              <Library className="w-3.5 h-3.5 text-amber-400" />
              <span>Biblioteca ({projectCount})</span>
            </button>
          )}
          {projectState && (
            <div className="inline-flex items-center p-1 rounded-lg bg-[#12161D] border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode('active');
                  onClearForceNew?.();
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  mode === 'active'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Projeto atual</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('new')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  mode === 'new'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>Novo projeto</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-950/50 border border-red-800/80 text-sm text-red-200">
          {error}
        </div>
      )}

      <form onSubmit={handleScanSubmit} className="flex flex-col gap-5">
        {/* Step A: Clear Project Target Banner (never ambiguous!) */}
        {mode === 'active' && projectState ? (
          <div className="p-4 rounded-xl bg-[#12161D] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs text-slate-400">
                As folhas enviadas abaixo serão salvas no projeto selecionado:
              </span>
              {editingName ? (
                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="text"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    autoFocus
                    className="px-3 py-1.5 rounded-lg bg-[#0E1117] border border-amber-500/70 text-sm text-slate-100 focus:outline-none"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleRenameSave();
                      } else if (e.key === 'Escape') {
                        setEditingName(false);
                        setRenameValue(projectState.project.name);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleRenameSave}
                    className="p-1.5 rounded-lg bg-amber-500 text-slate-950 cursor-pointer"
                    title="Salvar nome"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingName(false);
                      setRenameValue(projectState.project.name);
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
                    title="Cancelar"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-base font-semibold text-slate-100 truncate">
                    {projectState.project.name}
                  </span>
                  <span className="text-xs text-slate-500">
                    {projectState.sheets.length} folha{projectState.sheets.length === 1 ? '' : 's'} salva{projectState.sheets.length === 1 ? '' : 's'}
                  </span>
                </div>
              )}
            </div>

            {!editingName && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setRenameValue(projectState.project.name);
                    setEditingName(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0E1117] border border-slate-700 text-xs text-slate-200 hover:border-slate-500 cursor-pointer whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Renomear</span>
                </button>

                {confirmDelete ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleDeleteProject}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                    >
                      Confirmar exclusão
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0E1117] border border-slate-700 text-xs text-slate-400 hover:text-red-300 hover:border-red-800 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Excluir</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-[#12161D] border border-slate-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-col gap-1.5 flex-1 max-w-md">
              <label htmlFor="new-project-name" className="text-xs font-medium text-slate-300">
                Nome do novo personagem
              </label>
              <input
                id="new-project-name"
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="Ex.: Dimitri Guerra, Arqueira Elfa..."
                className="px-3.5 py-2 rounded-lg bg-[#0E1117] border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            <button
              type="button"
              onClick={handleLoadDemo}
              disabled={demoLoading}
              className="text-xs text-slate-400 hover:text-amber-300 underline underline-offset-4 cursor-pointer whitespace-nowrap self-start sm:self-end pb-2 disabled:opacity-50"
            >
              {demoLoading ? 'Criando exemplo...' : 'Ou testar com um personagem de exemplo'}
            </button>
          </div>
        )}

        {/* Step B: 3 Upload Slots with live previews */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Card 1: Base Sheet */}
          <div className="p-4 rounded-xl bg-[#12161D] border border-slate-800 flex flex-col gap-3">
            <div>
              <div className="text-xs text-amber-400 font-medium">1. Obrigatória</div>
              <h3 className="text-sm font-semibold text-slate-100 mt-0.5">
                Folha Base (corpo neutro)
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Personagem em roupas de baixo — frente, lado, costas e topo.
              </p>
            </div>
            <label className="mt-auto relative flex flex-col items-center justify-center gap-2 min-h-[140px] p-4 rounded-lg border border-dashed border-slate-700 hover:border-amber-500/70 bg-[#0E1117] cursor-pointer transition-colors overflow-hidden">
              {basePreview ? (
                <>
                  <img
                    src={basePreview}
                    alt="Prévia da Folha Base"
                    className="h-28 w-full object-contain rounded"
                  />
                  <span className="text-xs text-slate-300 truncate max-w-full">
                    {baseFile?.name}
                  </span>
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5 text-slate-400" />
                  <span className="text-xs text-slate-300 text-center">
                    Clique para enviar PNG, JPG ou WEBP
                  </span>
                </>
              )}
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
              <div className="text-xs text-slate-400 font-medium">2. Opcional · 1 ou mais folhas</div>
              <h3 className="text-sm font-semibold text-slate-100 mt-0.5">
                Kits de Roupas ({kitFiles.length})
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Cada imagem cria um figurino comparável lado a lado na etapa 6.
              </p>
            </div>
            {kitFiles.length > 0 && (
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
                      aria-label={`Remover Kit ${idx + 1}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <label className="mt-auto flex flex-col items-center justify-center gap-2 min-h-[140px] p-4 rounded-lg border border-dashed border-slate-700 hover:border-amber-500/70 bg-[#0E1117] cursor-pointer transition-colors text-xs text-slate-300">
              <Plus className="w-5 h-5 text-slate-400" />
              <span>Adicionar folha de kit</span>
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
              <div className="text-xs text-slate-400 font-medium">3. Opcional</div>
              <h3 className="text-sm font-semibold text-slate-100 mt-0.5">
                Acessórios (3 vistas)
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Personagem usando os itens + cada acessório em frente, lado e costas.
              </p>
            </div>
            <label className="mt-auto relative flex flex-col items-center justify-center gap-2 min-h-[140px] p-4 rounded-lg border border-dashed border-slate-700 hover:border-amber-500/70 bg-[#0E1117] cursor-pointer transition-colors overflow-hidden">
              {accPreview ? (
                <>
                  <img
                    src={accPreview}
                    alt="Prévia da Folha de Acessórios"
                    className="h-28 w-full object-contain rounded"
                  />
                  <span className="text-xs text-slate-300 truncate max-w-full">
                    {accFile?.name}
                  </span>
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5 text-slate-400" />
                  <span className="text-xs text-slate-300 text-center">
                    Clique para enviar acessórios
                  </span>
                </>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => setAccFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <span className="text-xs text-slate-400">
            {mode === 'new'
              ? `Será criado um novo projeto${newProjectName.trim() ? `: "${newProjectName.trim()}"` : ''}.`
              : `As folhas serão analisadas e salvas em "${projectState?.project.name}".`}
          </span>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <ScanSearch className="w-4 h-4" />
            <span>
              {loading
                ? 'Escaneando folhas...'
                : mode === 'new'
                  ? 'Criar e escanear'
                  : 'Escanear folhas'}
            </span>
          </button>
        </div>
      </form>

      {mode === 'active' && projectState && projectState.sheets.length > 0 && (
        <div className="border-t border-slate-800 pt-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-200">
              Folhas salvas em {projectState.project.name}
            </h3>
            <button
              type="button"
              onClick={() => onAdvanceStage(2)}
              className="text-xs text-amber-400 hover:text-amber-300 cursor-pointer whitespace-nowrap"
            >
              Ver proporções extraídas
            </button>
          </div>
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
