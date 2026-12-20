import { useEffect, useState } from 'react';
import { ArrowLeftRight, Eye, Focus } from 'lucide-react';

interface EyeColorControlCardProps {
  eyeLeftHex: string;
  eyeRightHex: string;
  onChangeEyes: (leftHex: string, rightHex: string) => void;
  onFocusFace?: () => void;
}

const EYE_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#3B281E', label: 'Castanho Escuro' },
  { hex: '#6B4423', label: 'Avelã' },
  { hex: '#D9A12B', label: 'Âmbar / Dourado' },
  { hex: '#2E7D5B', label: 'Verde Esmeralda' },
  { hex: '#38BDF8', label: 'Azul Gelo' },
  { hex: '#2563EB', label: 'Azul Cobalto' },
  { hex: '#64748B', label: 'Cinza Aço' },
  { hex: '#9333EA', label: 'Violeta' },
  { hex: '#DC2626', label: 'Carmesim' },
  { hex: '#E2E8F0', label: 'Branco / Fantasma' },
];

export function EyeColorControlCard({
  eyeLeftHex,
  eyeRightHex,
  onChangeEyes,
  onFocusFace,
}: EyeColorControlCardProps) {
  const isDifferent = eyeLeftHex.trim().toLowerCase() !== eyeRightHex.trim().toLowerCase();
  const [heterochromia, setHeterochromia] = useState(isDifferent);

  useEffect(() => {
    if (isDifferent && !heterochromia) {
      setHeterochromia(true);
    }
  }, [isDifferent, heterochromia]);

  const handleToggleHeterochromia = (checked: boolean) => {
    setHeterochromia(checked);
    if (!checked) {
      onChangeEyes(eyeLeftHex, eyeLeftHex);
    } else if (!isDifferent) {
      // Pick an immediately visible contrasting right-eye color so the user sees heterochromia right away
      const fallbackRight =
        eyeLeftHex.trim().toLowerCase() === '#d9a12b' ? '#38BDF8' : '#D9A12B';
      onChangeEyes(eyeLeftHex, fallbackRight);
    }
  };

  return (
    <div className="rounded-lg bg-[#0E1117] border border-slate-800 p-2.5 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
          <Eye className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Cor dos Olhos</span>
        </span>
        <div className="flex items-center gap-1.5">
          {heterochromia && (
            <button
              type="button"
              onClick={() => onChangeEyes(eyeRightHex, eyeLeftHex)}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 cursor-pointer"
              title="Inverter cor do olho esquerdo com o direito"
            >
              <ArrowLeftRight className="w-3 h-3" />
              <span>Inverter</span>
            </button>
          )}
          {onFocusFace && (
            <button
              type="button"
              onClick={onFocusFace}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-amber-300 cursor-pointer"
              title="Aproximar câmera no rosto para ver os olhos"
            >
              <Focus className="w-3 h-3" />
              <span>Rosto</span>
            </button>
          )}
        </div>
      </div>

      <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-md bg-[#12161D] border border-slate-800 text-[11px] text-slate-300 cursor-pointer">
        <span>Heterocromia (1 olho de cada cor)</span>
        <input
          type="checkbox"
          checked={heterochromia}
          onChange={(e) => handleToggleHeterochromia(e.target.checked)}
          className="accent-amber-500 cursor-pointer"
        />
      </label>

      {!heterochromia ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-md bg-[#12161D] border border-slate-800">
            <span className="text-[11px] text-slate-300">Ambos os Olhos</span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <span className="font-mono text-[10px] uppercase text-slate-400">{eyeLeftHex}</span>
              <input
                type="color"
                value={eyeLeftHex}
                onChange={(e) => onChangeEyes(e.target.value, e.target.value)}
                className="w-6 h-5 rounded bg-transparent border-0 cursor-pointer"
              />
            </label>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {EYE_SWATCHES.map((sw) => (
              <button
                key={sw.hex}
                type="button"
                onClick={() => onChangeEyes(sw.hex, sw.hex)}
                title={sw.label}
                className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${
                  eyeLeftHex.toLowerCase() === sw.hex.toLowerCase()
                    ? 'border-amber-400 scale-115'
                    : 'border-slate-700 hover:scale-105'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <div className="p-2 rounded-md bg-[#12161D] border border-slate-800 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold text-slate-200">Olho Esq.</span>
              <input
                type="color"
                value={eyeLeftHex}
                onChange={(e) => onChangeEyes(e.target.value, eyeRightHex)}
                className="w-5 h-4 rounded bg-transparent border-0 cursor-pointer"
              />
            </div>
            <div className="font-mono text-[9px] uppercase text-slate-400">{eyeLeftHex}</div>
            <div className="flex items-center gap-1 flex-wrap">
              {EYE_SWATCHES.slice(0, 8).map((sw) => (
                <button
                  key={`l_${sw.hex}`}
                  type="button"
                  onClick={() => onChangeEyes(sw.hex, eyeRightHex)}
                  title={`Olho Esquerdo: ${sw.label}`}
                  className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${
                    eyeLeftHex.toLowerCase() === sw.hex.toLowerCase()
                      ? 'border-amber-400 scale-110'
                      : 'border-slate-700'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
          </div>

          <div className="p-2 rounded-md bg-[#12161D] border border-slate-800 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold text-slate-200">Olho Dir.</span>
              <input
                type="color"
                value={eyeRightHex}
                onChange={(e) => onChangeEyes(eyeLeftHex, e.target.value)}
                className="w-5 h-4 rounded bg-transparent border-0 cursor-pointer"
              />
            </div>
            <div className="font-mono text-[9px] uppercase text-slate-400">{eyeRightHex}</div>
            <div className="flex items-center gap-1 flex-wrap">
              {EYE_SWATCHES.slice(0, 8).map((sw) => (
                <button
                  key={`r_${sw.hex}`}
                  type="button"
                  onClick={() => onChangeEyes(eyeLeftHex, sw.hex)}
                  title={`Olho Direito: ${sw.label}`}
                  className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${
                    eyeRightHex.toLowerCase() === sw.hex.toLowerCase()
                      ? 'border-amber-400 scale-110'
                      : 'border-slate-700'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
