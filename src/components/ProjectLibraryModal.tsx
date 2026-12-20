import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileUp,
  FolderOpen,
  Layers,
  Plus,
  Search,
  Shirt,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { ProjectLibrarySummary } from '../types/character';

interface ProjectLibraryModalProps {
  open: boolean;
  projects: ProjectLibrarySummary[];
  activeProjectId: string | null;
  importingMd: boolean;
  importError: string | null;
  onClose: () => void;
  onOpenProject: (projectId: string, openIn3D: boolean) => void;
  onDuplicateProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onImportMarkdownFile: (file: File) => void;
  onCreateNewProject: () => void;
}

const STYLE_LABELS: Record<string, string> = {
  noir_graphic: 'Noir Graphic',
  realistic: 'Realista',
  cartoon_stylized: 'Cartoon',
  anime: 'Anime',
  noir_comic: 'Noir HQ',
  eastern_anime: 'Anime',
  western_cartoon: 'Cartoon',
  chibi_stylized: 'Estilizado',
};

function formatDatePt(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function ProjectLibraryModal({
  open,
  projects,
  activeProjectId,
  importingMd,
  importError,
  onClose,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onImportMarkdownFile,
  onCreateNewProject,
}: ProjectLibraryModalProps) {
  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const mdInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => {
      const hay = [
        p.name,
        p.gender === 'female' ? 'mulher feminino' : p.gender === 'male' ? 'homem masculino' : '',
        p.style_family || '',
        p.art_style || '',
        ...(p.equipped_mh_names || []),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [projects, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] rounded-2xl bg-[#0E1117] border border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-[#12161D]">
          <div>
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-amber-400" />
              <span>Biblioteca de Projetos Salvos ({projects.length})</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Reabra qualquer personagem exatamente como foi salvo/exportado (medidas, roupas, cores, olhos e shader) ou recrie a partir de uma ficha <code className="text-amber-300">.md</code>.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={mdInputRef}
              type="file"
              accept=".md,.markdown,.txt,.json,text/markdown,text/plain"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onImportMarkdownFile(file);
                }
                e.currentTarget.value = '';
              }}
            />
            <button
              type="button"
              disabled={importingMd}
              onClick={() => mdInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/50 text-emerald-200 hover:bg-emerald-500/25 text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>{importingMd ? 'Recriando do .md...' : 'Recriar de Ficha (.md)'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCreateNewProject();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Projeto</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar biblioteca"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search & Feedback */}
        <div className="px-6 py-3 border-b border-slate-800/80 flex flex-col gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar por nome, gênero, estilo ou peça equipada..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#12161D] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>
          {importError && (
            <div className="p-2.5 rounded-lg bg-red-950/60 border border-red-800/80 text-xs text-red-200">
              {importError}
            </div>
          )}
        </div>

        {/* Project Cards Grid */}
        <div className="p-6 overflow-y-auto flex-1">
          {filtered.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-800 rounded-xl bg-[#12161D]/60">
              <p className="text-sm text-slate-300">
                {projects.length === 0
                  ? 'Nenhum personagem salvo ainda.'
                  : 'Nenhum projeto corresponde ao filtro digitado.'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Crie um novo personagem ou clique em “Recriar de Ficha (.md)” para importar um personagem exportado.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((proj) => {
                const isActive = proj.id === activeProjectId;
                const genderLabel =
                  proj.gender === 'female'
                    ? 'Mulher'
                    : proj.gender === 'male'
                      ? 'Homem'
                      : 'Humanoide';
                const styleLabel =
                  STYLE_LABELS[proj.style_family || proj.art_style] || proj.art_style;
                const isExported = Boolean(proj.last_exported_at || proj.exports_count > 0);

                return (
                  <div
                    key={proj.id}
                    className={`rounded-xl border p-4 flex flex-col gap-3 transition-colors ${
                      isActive
                        ? 'bg-amber-500/5 border-amber-500/60'
                        : 'bg-[#12161D] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {/* Sheet thumbnail or clean monogram avatar */}
                      <div className="w-16 h-16 rounded-lg bg-[#0B0D10] border border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                        {proj.first_sheet_path ? (
                          <img
                            src={`/api/files?path=${encodeURIComponent(proj.first_sheet_path)}`}
                            alt={proj.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-slate-400">
                            <User className="w-6 h-6 text-amber-400/80" />
                            <span className="text-[9px] uppercase tracking-wider mt-0.5 text-slate-500">
                              {proj.gender === 'female' ? 'FEM' : 'MASC'}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-slate-100 truncate">
                            {proj.name}
                          </h3>
                          {isActive && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/50 text-[10px] font-medium text-amber-300 shrink-0">
                              Aberto
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-slate-400">
                          <span>{genderLabel}</span>
                          {proj.height_m ? (
                            <>
                              <span>·</span>
                              <span className="font-mono text-slate-300">
                                {proj.height_m.toFixed(2)}m
                              </span>
                            </>
                          ) : null}
                          <span>·</span>
                          <span>{styleLabel}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-300">
                            <Shirt className="w-3 h-3 text-cyan-400" />
                            {proj.equipped_mh_count} {proj.equipped_mh_count === 1 ? 'peça MH' : 'peças MH'}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-300">
                            <Layers className="w-3 h-3 text-slate-400" />
                            {proj.accessories_count} acess.
                          </span>
                          {isExported ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-[10px] text-emerald-300">
                              <CheckCircle2 className="w-3 h-3" />
                              Concluído / Exportado
                            </span>
                          ) : proj.has_saved_studio_state ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-[10px] text-amber-200">
                              <Sparkles className="w-3 h-3" />
                              Estado 3D salvo
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-500">
                              Rascunho
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {proj.equipped_mh_names.length > 0 && (
                      <div className="text-[11px] text-slate-400 truncate bg-[#0B0D10] px-2.5 py-1.5 rounded-lg border border-slate-800/80">
                        <span className="text-slate-500">Equipado: </span>
                        {proj.equipped_mh_names.join(', ')}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                      <span className="text-[10px] text-slate-500">
                        Salvo: {formatDatePt(proj.last_saved_at)}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {confirmDeleteId === proj.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteProject(proj.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 rounded-md bg-red-600 hover:bg-red-500 text-white text-[11px] font-medium cursor-pointer"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-md bg-slate-800 text-slate-300 text-[11px] cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              title="Duplicar personagem"
                              onClick={() => onDuplicateProject(proj.id)}
                              className="p-1.5 rounded-md bg-[#0B0D10] border border-slate-800 text-slate-400 hover:text-slate-100 hover:border-slate-700 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Excluir projeto"
                              onClick={() => setConfirmDeleteId(proj.id)}
                              className="p-1.5 rounded-md bg-[#0B0D10] border border-slate-800 text-slate-400 hover:text-red-300 hover:border-red-800/70 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onOpenProject(proj.id, true);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                              <span>Reabrir no 3D</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
