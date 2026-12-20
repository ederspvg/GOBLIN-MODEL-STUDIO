import { useEffect, useState } from 'react';
import { Database, Ruler, Table2 } from 'lucide-react';
import type { DetectedViewBox, ProjectFullState, SchemasJsonFile } from '../types/character';
import { safeFetchJson } from '../utils/safeFetchJson';

interface ScanInspectorProps {
  projectState: ProjectFullState | null;
  dbInspectorOnly?: boolean;
  onAdvanceStage?: (stage: number) => void;
}

export function ScanInspector({
  projectState,
  dbInspectorOnly = false,
  onAdvanceStage,
}: ScanInspectorProps) {
  const [schema, setSchema] = useState<SchemasJsonFile | null>(null);
  const [selectedTable, setSelectedTable] = useState<string>('projects');
  const [tableRows, setTableRows] = useState<Record<string, unknown>[]>([]);
  const [loadingTable, setLoadingTable] = useState(false);

  useEffect(() => {
    safeFetchJson<SchemasJsonFile>('/api/schema')
      .then((data) => {
        setSchema(data);
        if (data.tables.length > 0 && !selectedTable) {
          setSelectedTable(data.tables[0].name);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedTable) return;
    setLoadingTable(true);
    safeFetchJson<{ rows?: Record<string, unknown>[] }>(
      `/api/db/tables/${encodeURIComponent(selectedTable)}?limit=30`
    )
      .then((d) => setTableRows(Array.isArray(d.rows) ? d.rows : []))
      .catch(() => setTableRows([]))
      .finally(() => setLoadingTable(false));
  }, [selectedTable, projectState]);

  const prop = projectState?.proportions;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">
            {dbInspectorOnly
              ? 'Inspector DB (schemas.json → SQLite)'
              : '02. Proporções Extraídas & Banco SQLite'}
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            DDL gerado dinamicamente a partir de <span className="font-mono text-slate-300">schemas.json</span> e persistido em <span className="font-mono text-slate-300">data/charforge.sqlite</span>.
          </p>
        </div>
        {!dbInspectorOnly && onAdvanceStage && (
          <button
            type="button"
            onClick={() => onAdvanceStage(3)}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Avançar para Texturas IA
          </button>
        )}
      </div>

      {!dbInspectorOnly && prop && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Proportions Matrix */}
          <div className="xl:col-span-5 p-4 rounded-xl bg-[#12161D] border border-slate-800 flex flex-col gap-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Ruler className="w-4 h-4 text-amber-400" />
              <span>Razões Anatômicas Escaneadas</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{prop.ai_description}</p>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs border-t border-slate-800 pt-3">
              {[
                ['Estilo', projectState?.project.art_style],
                ['Altura Total', `${prop.total_height_m.toFixed(2)} m`],
                ['Proporção Cabeças', `${prop.head_to_body_ratio.toFixed(1)}x`],
                ['Ombros', `${prop.shoulder_width_ratio.toFixed(2)}x`],
                ['Cintura / Quadril', `${prop.waist_width_ratio.toFixed(2)} / ${prop.hip_width_ratio.toFixed(2)}`],
                ['Braços / Pernas', `${prop.arm_length_ratio.toFixed(2)} / ${prop.leg_length_ratio.toFixed(2)}`],
                ['Escala Mãos / Pés', `${prop.hand_scale.toFixed(2)} / ${prop.foot_scale.toFixed(2)}`],
                ['Músculo / Gordura', `${Math.round(prop.muscle_volume * 100)}% / ${Math.round(prop.body_fat_volume * 100)}%`],
              ].map(([k, v]) => (
                <div key={String(k)} className="flex items-center justify-between py-1 border-b border-slate-800/60">
                  <span className="text-slate-400">{k}</span>
                  <span className="font-mono text-slate-100 tabular-nums">{v}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Detected View Bounding Boxes */}
          <div className="xl:col-span-7 p-4 rounded-xl bg-[#12161D] border border-slate-800 flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-slate-100">
              Vistas & Quadrantes Detectados nas Folhas
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {projectState?.sheets.map((sheet) => {
                const boxes: DetectedViewBox[] = JSON.parse(sheet.detected_views_json || '[]');
                return (
                  <div
                    key={sheet.id}
                    className="rounded-lg bg-[#0E1117] border border-slate-800 p-2.5 flex flex-col gap-2"
                  >
                    <div className="relative h-36 bg-slate-950 rounded overflow-hidden">
                      <img
                        src={`/api/files?path=${encodeURIComponent(sheet.file_path)}`}
                        alt={sheet.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                      {boxes.map((b, i) => (
                        <div
                          key={`${b.view}_${i}`}
                          style={{
                            left: `${b.x * 100}%`,
                            top: `${b.y * 100}%`,
                            width: `${b.w * 100}%`,
                            height: `${b.h * 100}%`,
                          }}
                          className="absolute border border-amber-400/70 pointer-events-none"
                        >
                          <span className="bg-slate-950/85 text-amber-300 font-mono text-[10px] px-1">
                            {b.view}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200 truncate">{sheet.label}</span>
                      <span className="font-mono text-slate-400">{sheet.neutral_bg_hex}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Live SQLite Browser */}
      <div className="p-4 rounded-xl bg-[#12161D] border border-slate-800 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Database className="w-4 h-4 text-amber-400" />
            <span>Navegador SQLite em Tempo Real</span>
          </div>
          {schema && (
            <span className="text-xs text-slate-400 font-mono">
              {schema.databaseFile} · v{schema.version} · {schema.tables.length} tabelas
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {schema?.tables.map((t) => (
            <button
              key={t.name}
              type="button"
              onClick={() => setSelectedTable(t.name)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                selectedTable === t.name
                  ? 'bg-amber-500/15 text-amber-200 border border-amber-500/50'
                  : 'bg-[#0E1117] text-slate-400 border border-slate-800 hover:text-slate-200'
              }`}
            >
              <Table2 className="w-3 h-3" />
              <span>{t.name}</span>
            </button>
          ))}
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0E1117]">
          {loadingTable ? (
            <div className="p-4 text-xs text-slate-400">Consultando SQLite...</div>
          ) : tableRows.length === 0 ? (
            <div className="p-4 text-xs text-slate-500">
              Nenhum registro nesta tabela ainda.
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60">
                  {Object.keys(tableRows[0]).map((col) => (
                    <th key={col} className="px-3 py-2 font-mono font-medium text-slate-300 whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row, idx) => (
                  <tr key={idx} className="border-b border-slate-800/50 hover:bg-slate-900/40">
                    {Object.entries(row).map(([col, val]) => (
                      <td
                        key={col}
                        className="px-3 py-2 font-mono text-slate-400 max-w-[260px] truncate tabular-nums"
                        title={String(val ?? '')}
                      >
                        {val === null ? 'NULL' : String(val)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
