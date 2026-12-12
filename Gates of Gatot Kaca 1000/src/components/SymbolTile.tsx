import React from 'react';
import { ASSETS, SYMBOL_DEFINITIONS } from '../data/symbols';
import { CellData } from '../types/game';

interface SymbolTileProps {
  cell: CellData;
  colIndex: number;
  rowIndex: number;
  isTurbo: boolean;
  isBursting: boolean;
  isOrbTriggering: boolean;
  batterySaver?: boolean;
}

export const SymbolTile: React.FC<SymbolTileProps> = ({
  cell,
  colIndex,
  rowIndex,
  isTurbo,
  isBursting,
  isOrbTriggering,
  batterySaver = false,
}) => {
  const def = SYMBOL_DEFINITIONS[cell.symbolId];

  const dropDelay = cell.isTumbling
    ? `${rowIndex * (isTurbo ? 16 : 26)}ms`
    : `${rowIndex * (isTurbo ? 10 : 18)}ms`;

  const glintDelay = `${((colIndex * 0.55 + rowIndex * 0.42) % 3.2).toFixed(2)}s`;

  const animClass = isBursting
    ? 'animate-burst-out'
    : cell.isWinning
      ? 'animate-win-pulse'
      : cell.isTumbling
        ? 'animate-tumble-fall'
        : cell.isNew
          ? 'animate-reel-drop'
          : '';

  if (cell.symbolId === 'scatter') {
    return (
      <div
        className={`relative w-full h-full flex items-center justify-center p-[2%] ${animClass}`}
        style={{ animationDelay: !cell.isWinning && !isBursting ? dropDelay : undefined }}
      >
        {/* Real-time electric golden frame when Scatter triggers */}
        {cell.isWinning && (
          <div
            className="pointer-events-none absolute -inset-[8%] z-20 animate-win-border-sprite mix-blend-screen drop-shadow-[0_0_12px_rgba(255,224,70,0.95)]"
            style={{ backgroundImage: `url(${ASSETS.winBorderStrip})` }}
          />
        )}

        <div
          className={`relative w-full h-full flex items-center justify-center ${
            cell.isWinning ? 'drop-shadow-[0_0_18px_rgba(255,230,80,1)] scale-105' : ''
          }`}
        >
          {/* Real-time 4-frame golden flame aura behind Scatter when winning */}
          {!batterySaver && cell.isWinning && (
            <div
              className="pointer-events-none absolute -inset-[8%] animate-scatter-fire-sprite mix-blend-screen opacity-95"
              style={{
                backgroundImage: `url(${ASSETS.scatterFireStrip})`,
                animationDelay: glintDelay,
              }}
            />
          )}
          <img
            src={ASSETS.scatterIcon}
            alt="Scatter Gatot Kaca"
            referrerPolicy="no-referrer"
            className="relative z-10 w-[96%] h-[96%] object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.92)]"
          />
        </div>
      </div>
    );
  }

  if (cell.symbolId === 'multiplier') {
    const val = cell.multiplierValue ?? 2;
    const tier = cell.orbTier ?? 'green';
    const isGrandOrb = val >= 500;

    const orbGlow =
      tier === 'red'
        ? 'drop-shadow(0 0 12px rgba(239,68,68,0.92))'
        : tier === 'purple'
          ? 'drop-shadow(0 0 12px rgba(192,38,211,0.92))'
          : tier === 'blue'
            ? 'drop-shadow(0 0 12px rgba(59,130,246,0.92))'
            : 'drop-shadow(0 0 10px rgba(34,197,94,0.88))';

    const orbStaticImage =
      tier === 'red'
        ? ASSETS.orbRed
        : tier === 'purple'
          ? ASSETS.orbPurple
          : tier === 'blue'
            ? ASSETS.orbBlue
            : ASSETS.orbGreen;

    const orbEnergyStrip =
      tier === 'red'
        ? ASSETS.orbRedStrip
        : tier === 'purple'
          ? ASSETS.orbPurpleStrip
          : tier === 'blue'
            ? ASSETS.orbBlueStrip
            : ASSETS.orbGreenStrip;

    const lightningStrip =
      tier === 'red'
        ? ASSETS.lightningRedStrip
        : tier === 'purple'
          ? ASSETS.lightningPurpleStrip
          : tier === 'blue'
            ? ASSETS.lightningBlueStrip
            : ASSETS.lightningGreenStrip;

    const arcTintFilter =
      tier === 'red'
        ? 'hue-rotate(135deg) saturate(1.8) brightness(1.15)'
        : tier === 'purple'
          ? 'hue-rotate(55deg) saturate(1.6) brightness(1.15)'
          : tier === 'green'
            ? 'hue-rotate(-95deg) saturate(1.6) brightness(1.15)'
            : 'saturate(1.3) brightness(1.15)';

    const orbAuraBg =
      tier === 'red'
        ? 'bg-[radial-gradient(circle,rgba(248,113,113,0.72)_0%,rgba(220,38,38,0.28)_55%,transparent_76%)]'
        : tier === 'purple'
          ? 'bg-[radial-gradient(circle,rgba(232,121,249,0.72)_0%,rgba(168,85,247,0.28)_55%,transparent_76%)]'
          : tier === 'blue'
            ? 'bg-[radial-gradient(circle,rgba(56,189,248,0.78)_0%,rgba(37,99,235,0.32)_55%,transparent_76%)]'
            : 'bg-[radial-gradient(circle,rgba(74,222,128,0.72)_0%,rgba(22,163,74,0.28)_55%,transparent_76%)]';

    return (
      <div
        className={`relative w-full h-full flex items-center justify-center p-[3.5%] ${animClass}`}
        style={{ animationDelay: !cell.isWinning && !isBursting ? dropDelay : undefined }}
      >
        {/* Real-time 4-frame vertical lightning strike when Multiplier Orbs trigger */}
        {isOrbTriggering && (
          <div
            className="pointer-events-none absolute -top-[185%] left-1/2 -translate-x-1/2 w-[96%] h-[285%] z-30 mix-blend-screen animate-lightning-strike animate-lightning-strip"
            style={{ backgroundImage: `url(${lightningStrip})` }}
          />
        )}

        <div
          className={`relative w-[95%] h-[95%] flex items-center justify-center ${
            isOrbTriggering ? 'animate-orb-strike' : batterySaver ? '' : 'animate-orb-pulse'
          }`}
          style={{ filter: orbGlow }}
        >
          {/* Outer glowing electric aura matching jdj_a99bc07e.png */}
          <div className={`pointer-events-none -inset-[8%] absolute rounded-full ${orbAuraBg}`} />

          {isGrandOrb ? (
            <>
              <img
                src={ASSETS.grandOrb}
                alt={`Pengali Agung ${val}x`}
                referrerPolicy="no-referrer"
                className="relative z-10 w-[108%] h-[108%] object-contain"
              />
              {!batterySaver && (
                <div
                  className="pointer-events-none absolute inset-[20%] z-10 rounded-full animate-orb-energy-sprite mix-blend-screen opacity-85"
                  style={{
                    backgroundImage: `url(${orbEnergyStrip})`,
                    animationDelay: glintDelay,
                  }}
                />
              )}
            </>
          ) : (
            <>
              {batterySaver ? (
                <img
                  src={orbStaticImage}
                  alt={`Pengali ${val}x`}
                  referrerPolicy="no-referrer"
                  className="relative z-10 w-full h-full object-contain"
                />
              ) : (
                <>
                  {/* Tight 6-frame real-time crackling plasma sphere filling the gold spiked bezel */}
                  <div
                    className="pointer-events-none absolute inset-[9.5%] rounded-full overflow-hidden animate-orb-energy-sprite"
                    style={{
                      backgroundImage: `url(${orbEnergyStrip})`,
                      animationDelay: glintDelay,
                    }}
                  />
                  <img
                    src={ASSETS.orbBezelGold}
                    alt={`Pengali ${val}x`}
                    referrerPolicy="no-referrer"
                    className="relative z-10 w-full h-full object-contain pointer-events-none"
                  />
                </>
              )}
            </>
          )}

          {/* Real-time crackling electric arcs inside & rimming the orb */}
          {!batterySaver && (
            <div
              className="pointer-events-none absolute inset-[7%] z-10 rounded-full animate-orb-arc-sprite mix-blend-screen opacity-95"
              style={{
                backgroundImage: `url(${ASSETS.orbArcStrip})`,
                filter: arcTintFilter,
                animationDelay: glintDelay,
              }}
            />
          )}

          <span
            className="absolute inset-0 flex items-center justify-center font-display font-black text-[#fff7b2] tabular-nums pointer-events-none leading-none z-20"
            style={{
              fontSize:
                val >= 1000
                  ? 'clamp(11px, 1.35vw, 22px)'
                  : val >= 100
                    ? 'clamp(12px, 1.5vw, 25px)'
                    : 'clamp(14px, 1.75vw, 29px)',
              textShadow:
                '-2px -2px 0 #3f0e00, 2px -2px 0 #3f0e00, -2px 2px 0 #3f0e00, 2px 2px 0 #3f0e00, 0 0 10px rgba(0,0,0,0.95)',
            }}
          >
            {val}x
          </span>
        </div>
      </div>
    );
  }

  const burstStrip =
    cell.symbolId === 'gem_purple'
      ? ASSETS.burstPurpleStrip
      : cell.symbolId === 'gem_blue'
        ? ASSETS.burstBlueStrip
        : cell.symbolId === 'amulet' || cell.symbolId === 'gem_green'
          ? ASSETS.burstCyanStrip
          : cell.symbolId === 'gem_red' || cell.symbolId === 'ring'
            ? ASSETS.burstRedStrip
            : ASSETS.burstGoldStrip;

  return (
    <div
      className={`relative w-full h-full flex items-center justify-center p-[4.5%] transition-transform duration-150 ${animClass}`}
      style={{ animationDelay: !cell.isWinning && !isBursting ? dropDelay : undefined }}
    >
      {/* Real-time Pragmatic Play 6-frame animated electric win border + inner radiance */}
      {cell.isWinning && !isBursting && (
        <>
          <div className="absolute inset-[4%] rounded-lg bg-[radial-gradient(circle,rgba(255,232,105,0.52)_0%,rgba(255,170,20,0.22)_58%,transparent_80%)] pointer-events-none" />
          <div
            className="pointer-events-none absolute -inset-[10%] z-20 animate-win-border-sprite mix-blend-screen drop-shadow-[0_0_12px_rgba(255,224,70,0.95)]"
            style={{ backgroundImage: `url(${ASSETS.winBorderStrip})` }}
          />
        </>
      )}

      {/* Real-time 6-frame symbol-matched Pragmatic Play shatter explosion when symbol bursts */}
      {isBursting && (
        <div
          className="pointer-events-none absolute -inset-[18%] z-30 animate-burst-sprite mix-blend-screen"
          style={{ backgroundImage: `url(${burstStrip})` }}
        />
      )}

      <div className="relative z-10 w-[95%] h-[95%] flex items-center justify-center overflow-hidden rounded-lg">
        <img
          src={def.image}
          alt={def.name}
          referrerPolicy="no-referrer"
          className={`w-full h-full object-contain drop-shadow-[0_4px_5px_rgba(0,0,0,0.88)] ${
            cell.isWinning ? 'brightness-120' : ''
          }`}
        />

        {/* Real-time staggered crystal specular sheen across idle symbols */}
        {!batterySaver && !cell.isWinning && !isBursting && (
          <div
            className="pointer-events-none absolute inset-y-[-25%] left-[-30%] w-[48%] bg-gradient-to-r from-transparent via-white/40 to-transparent animate-symbol-glint"
            style={{ animationDelay: glintDelay }}
          />
        )}
      </div>
    </div>
  );
};
