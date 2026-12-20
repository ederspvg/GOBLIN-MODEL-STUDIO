import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Eye, Focus } from 'lucide-react';
import {
  DEFAULT_EYE_IRIS_DISC_PCT,
  EYE_PACK_META,
  EYE_TEXTURE_PRESETS,
  drawCalibratedEyeDisc,
  findEyePreset,
  irisDiscPctToPx1024,
  type EyeMaterialPackId,
} from '../utils/eyeMaterialPacks';

export interface EyeConfigPatch {
  eye_left_hex?: string;
  eye_right_hex?: string;
  eye_left_pack?: string;
  eye_left_texture?: string;
  eye_right_pack?: string;
  eye_right_texture?: string;
  eye_iris_disc_pct?: number;
}

interface EyeColorControlCardProps {
  eyeLeftHex: string;
  eyeRightHex: string;
  eyeLeftPack?: string;
  eyeLeftTexture?: string;
  eyeRightPack?: string;
  eyeRightTexture?: string;
  eyeIrisDiscPct?: number;
  onChangeEyeConfig: (patch: EyeConfigPatch) => void;
  onFocusFace?: () => void;
}

function EyeDiscPreview({
  irisHex,
  pack,
  textureFile,
  irisDiscPct,
  label,
}: {
  irisHex: string;
  pack: string;
  textureFile: string;
  irisDiscPct: number;
  label: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawCalibratedEyeDisc(ctx, canvas.width, {
      irisHex,
      pack,
      textureFile,
      irisDiscPct,
      mode: 'preview_globe',
    });
  }, [irisHex, pack, textureFile, irisDiscPct]);

  return (
    <div className="flex flex-col items-center gap-1 shrink-0">
      <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-slate-700 shadow-inner bg-slate-900">
        <canvas
          ref={canvasRef}
          width={96}
          height={96}
          className="w-full h-full block"
          aria-label={label}
        />
      </div>
      <span className="text-[9px] font-mono text-slate-400">{label}</span>
    </div>
  );
}

export function EyeColorControlCard({
  eyeLeftHex,
  eyeRightHex,
  eyeLeftPack = 'system_eye_materials01',
  eyeLeftTexture = 'grey_steel_eye.png',
  eyeRightPack = 'system_eye_materials01',
  eyeRightTexture = 'grey_steel_eye.png',
  eyeIrisDiscPct = DEFAULT_EYE_IRIS_DISC_PCT,
  onChangeEyeConfig,
  onFocusFace,
}: EyeColorControlCardProps) {
  const isDifferent =
    eyeLeftHex.trim().toLowerCase() !== eyeRightHex.trim().toLowerCase() ||
    eyeLeftTexture !== eyeRightTexture ||
    eyeLeftPack !== eyeRightPack;

  const [heterochromia, setHeterochromia] = useState(isDifferent);

  useEffect(() => {
    if (isDifferent && !heterochromia) {
      setHeterochromia(true);
    }
  }, [isDifferent, heterochromia]);

  const discPct = Math.round(Math.max(30, Math.min(72, eyeIrisDiscPct || DEFAULT_EYE_IRIS_DISC_PCT)));
  const discPx1024 = irisDiscPctToPx1024(discPct);

  const handleToggleHeterochromia = (checked: boolean) => {
    setHeterochromia(checked);
    if (!checked) {
      onChangeEyeConfig({
        eye_right_hex: eyeLeftHex,
        eye_right_pack: eyeLeftPack,
        eye_right_texture: eyeLeftTexture,
      });
    } else if (!isDifferent) {
      const altPreset =
        eyeLeftTexture === 'amber_wolf_eye.png'
          ? findEyePreset('system_eye_materials02', 'blue_ice_eye.png')
          : findEyePreset('system_eye_materials02', 'amber_wolf_eye.png');
      if (altPreset) {
        onChangeEyeConfig({
          eye_right_pack: altPreset.pack,
          eye_right_texture: altPreset.fileName,
          eye_right_hex: altPreset.irisHex,
        });
      }
    }
  };

  const applyPackSelection = (side: 'both' | 'left' | 'right', nextPack: EyeMaterialPackId) => {
    const firstInPack = EYE_TEXTURE_PRESETS.find((p) => p.pack === nextPack);
    if (!firstInPack) return;
    if (side === 'both') {
      onChangeEyeConfig({
        eye_left_pack: firstInPack.pack,
        eye_left_texture: firstInPack.fileName,
        eye_left_hex: firstInPack.irisHex,
        eye_right_pack: firstInPack.pack,
        eye_right_texture: firstInPack.fileName,
        eye_right_hex: firstInPack.irisHex,
      });
    } else if (side === 'left') {
      onChangeEyeConfig({
        eye_left_pack: firstInPack.pack,
        eye_left_texture: firstInPack.fileName,
        eye_left_hex: firstInPack.irisHex,
      });
    } else {
      onChangeEyeConfig({
        eye_right_pack: firstInPack.pack,
        eye_right_texture: firstInPack.fileName,
        eye_right_hex: firstInPack.irisHex,
      });
    }
  };

  const applyTextureSelection = (side: 'both' | 'left' | 'right', pack: string, fileName: string) => {
    const preset = findEyePreset(pack, fileName);
    if (!preset) return;
    if (side === 'both') {
      onChangeEyeConfig({
        eye_left_pack: preset.pack,
        eye_left_texture: preset.fileName,
        eye_left_hex: preset.irisHex,
        eye_right_pack: preset.pack,
        eye_right_texture: preset.fileName,
        eye_right_hex: preset.irisHex,
      });
    } else if (side === 'left') {
      onChangeEyeConfig({
        eye_left_pack: preset.pack,
        eye_left_texture: preset.fileName,
        eye_left_hex: preset.irisHex,
      });
    } else {
      onChangeEyeConfig({
        eye_right_pack: preset.pack,
        eye_right_texture: preset.fileName,
        eye_right_hex: preset.irisHex,
      });
    }
  };

  const renderEyeSelector = (
    side: 'both' | 'left' | 'right',
    title: string,
    pack: string,
    textureFile: string,
    hex: string
  ) => {
    const packPresets = EYE_TEXTURE_PRESETS.filter((p) => p.pack === pack);
    const activePresets = packPresets.length > 0 ? packPresets : EYE_TEXTURE_PRESETS;
    return (
      <div className="p-2 rounded-md bg-[#12161D] border border-slate-800 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[10px] font-semibold text-slate-200">{title}</span>
          <label className="inline-flex items-center gap-1 cursor-pointer">
            <span className="font-mono text-[9px] uppercase text-slate-400">{hex}</span>
            <input
              type="color"
              value={hex}
              onChange={(e) => {
                const nextHex = e.target.value;
                if (side === 'both') {
                  onChangeEyeConfig({ eye_left_hex: nextHex, eye_right_hex: nextHex });
                } else if (side === 'left') {
                  onChangeEyeConfig({ eye_left_hex: nextHex });
                } else {
                  onChangeEyeConfig({ eye_right_hex: nextHex });
                }
              }}
              className="w-5 h-4 rounded bg-transparent border-0 cursor-pointer"
              title="Ajuste fino do tom da íris"
            />
          </label>
        </div>

        <select
          value={pack}
          onChange={(e) => applyPackSelection(side, e.target.value as EyeMaterialPackId)}
          className="w-full px-1.5 py-1 rounded bg-[#0E1117] border border-slate-700 text-[10px] text-slate-200 focus:outline-none focus:border-amber-500"
          aria-label={`Pack de textura ${title}`}
        >
          {EYE_PACK_META.map((pm) => (
            <option key={pm.id} value={pm.id}>
              {pm.label}
            </option>
          ))}
        </select>

        <select
          value={textureFile}
          onChange={(e) => applyTextureSelection(side, pack, e.target.value)}
          className="w-full px-1.5 py-1 rounded bg-[#0E1117] border border-slate-700 text-[10px] text-slate-200 focus:outline-none focus:border-amber-500"
          aria-label={`Textura ${title}`}
        >
          {activePresets.map((pr) => (
            <option key={pr.id} value={pr.fileName}>
              {pr.label} ({pr.fileName})
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 flex-wrap pt-0.5">
          {activePresets.map((pr) => (
            <button
              key={pr.id}
              type="button"
              onClick={() => applyTextureSelection(side, pr.pack, pr.fileName)}
              title={`${pr.label} — ${pr.pack}/${pr.fileName}`}
              className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${
                textureFile === pr.fileName
                  ? 'border-amber-400 scale-110'
                  : 'border-slate-700 hover:scale-105'
              }`}
              style={{ backgroundColor: pr.irisHex }}
            />
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="rounded-lg bg-[#0E1117] border border-slate-800 p-2.5 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
          <Eye className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Olhos · Packs MPFB2 & Disco</span>
        </span>
        <div className="flex items-center gap-1.5">
          {heterochromia && (
            <button
              type="button"
              onClick={() =>
                onChangeEyeConfig({
                  eye_left_hex: eyeRightHex,
                  eye_right_hex: eyeLeftHex,
                  eye_left_pack: eyeRightPack,
                  eye_right_pack: eyeLeftPack,
                  eye_left_texture: eyeRightTexture,
                  eye_right_texture: eyeLeftTexture,
                })
              }
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 cursor-pointer"
              title="Inverter olho esquerdo com direito"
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
              title="Aproximar câmera no rosto para conferir os olhos"
            >
              <Focus className="w-3 h-3" />
              <span>Rosto</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Calibrated Circular Eyeball Preview (shows sclera corners + black pupil + iris disc %) */}
      <div className="flex items-center justify-around gap-2 py-1.5 px-2 rounded-md bg-[#12161D] border border-slate-800/80">
        <EyeDiscPreview
          irisHex={eyeLeftHex}
          pack={eyeLeftPack}
          textureFile={eyeLeftTexture}
          irisDiscPct={discPct}
          label="Olho Esq."
        />
        <div className="flex flex-col items-center text-center gap-0.5">
          <span className="text-[10px] font-semibold text-amber-300">Disco {discPct}%</span>
          <span className="text-[9px] font-mono text-slate-400">{discPx1024} px / 1024²</span>
          <span className="text-[9px] text-slate-500">
            {discPct >= 48 && discPct <= 56 ? 'Calibração ideal ✓' : 'Customizado'}
          </span>
        </div>
        <EyeDiscPreview
          irisHex={heterochromia ? eyeRightHex : eyeLeftHex}
          pack={heterochromia ? eyeRightPack : eyeLeftPack}
          textureFile={heterochromia ? eyeRightTexture : eyeLeftTexture}
          irisDiscPct={discPct}
          label="Olho Dir."
        />
      </div>

      {/* Iris Disc % Calibration Slider */}
      <label className="flex flex-col gap-1 px-2 py-1.5 rounded-md bg-[#12161D] border border-slate-800">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-slate-300">Diâmetro da Íris (% do globo)</span>
          <span className="font-mono text-amber-300">
            {discPct}% · {discPx1024}px
          </span>
        </div>
        <input
          type="range"
          min={35}
          max={68}
          step={1}
          value={discPct}
          onChange={(e) => onChangeEyeConfig({ eye_iris_disc_pct: Number(e.target.value) })}
          className="w-full accent-amber-500 h-1.5 cursor-pointer"
        />
        <div className="flex items-center justify-between text-[9px] text-slate-500">
          <span>35% (esclera ampla)</span>
          <span>52% ref. (245px)</span>
          <span>68% (anime)</span>
        </div>
      </label>

      <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-md bg-[#12161D] border border-slate-800 text-[11px] text-slate-300 cursor-pointer">
        <span>Heterocromia (1 textura/cor por olho)</span>
        <input
          type="checkbox"
          checked={heterochromia}
          onChange={(e) => handleToggleHeterochromia(e.target.checked)}
          className="accent-amber-500 cursor-pointer"
        />
      </label>

      {!heterochromia ? (
        renderEyeSelector('both', 'Ambos os Olhos', eyeLeftPack, eyeLeftTexture, eyeLeftHex)
      ) : (
        <div className="flex flex-col gap-2">
          {renderEyeSelector('left', 'Olho Esquerdo (eye_l)', eyeLeftPack, eyeLeftTexture, eyeLeftHex)}
          {renderEyeSelector('right', 'Olho Direito (eye_r)', eyeRightPack, eyeRightTexture, eyeRightHex)}
        </div>
      )}
    </div>
  );
}
