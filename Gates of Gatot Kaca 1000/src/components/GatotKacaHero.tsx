import React from 'react';
import { ASSETS } from '../data/symbols';

interface GatotKacaHeroProps {
  isPowered: boolean;
  isOrbsTriggering: boolean;
  isFreeSpinMode: boolean;
  batterySaver: boolean;
}

export const GatotKacaHero: React.FC<GatotKacaHeroProps> = ({
  isPowered,
  isOrbsTriggering,
  isFreeSpinMode,
  batterySaver,
}) => {
  const activeSurge = isPowered || isOrbsTriggering;
  const useGoldenArmor = isFreeSpinMode || activeSurge;

  return (
    <div
      className="relative h-full max-w-full aspect-[9/16] select-none pointer-events-none"
      aria-label="Gatot Kaca"
    >
      {/* Ground anchor shadow */}
      <div
        className="absolute left-[14%] right-[12%] bottom-[2.5%] h-[6%] rounded-full bg-black/75 blur-[6px]"
        aria-hidden="true"
      />

      {/* Ambient hero power aura */}
      {!batterySaver && (
        <div
          className={`absolute inset-x-[-10%] top-[6%] bottom-[8%] rounded-full transition-opacity duration-500 ${
            activeSurge
              ? 'opacity-95 bg-[radial-gradient(circle_at_45%_44%,rgba(250,204,21,0.42)_0%,rgba(56,189,248,0.28)_44%,transparent_72%)]'
              : isFreeSpinMode
                ? 'opacity-80 bg-[radial-gradient(circle_at_45%_44%,rgba(250,204,21,0.32)_0%,rgba(168,85,247,0.2)_48%,transparent_72%)]'
                : 'opacity-45 bg-[radial-gradient(circle_at_45%_44%,rgba(56,189,248,0.22)_0%,rgba(139,92,246,0.14)_46%,transparent_72%)]'
          }`}
          aria-hidden="true"
        />
      )}

      {/* Body electric arc surge behind character when powered or during Free Spins */}
      {!batterySaver && (activeSurge || isFreeSpinMode) && (
        <div
          className={`absolute -inset-x-[18%] top-[6%] bottom-[8%] mix-blend-screen opacity-95 ${
            useGoldenArmor ? 'animate-hero-arc-gold' : 'animate-hero-arc-blue'
          }`}
          style={{
            backgroundImage: `url(${
              useGoldenArmor ? ASSETS.heroArcGoldStrip : ASSETS.heroArcBlueStrip
            })`,
          }}
          aria-hidden="true"
        />
      )}

      {/* Flowing Purple Cape & Back Hair Layer */}
      <div className={`absolute inset-0 ${batterySaver ? '' : 'animate-rig-cape'}`}>
        <img
          src={ASSETS.heroCapePurple}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[44%] top-[24%] w-[52%] h-auto rotate-[22deg] opacity-95 drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
        />
        <img
          src={ASSETS.heroCapePurple}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[18%] top-[28%] w-[42%] h-auto -scale-x-100 -rotate-[16deg] opacity-85 drop-shadow-[0_6px_12px_rgba(0,0,0,0.8)]"
        />
        <img
          src={ASSETS.heroHairBack}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[46%] top-[11%] w-[22%] h-auto rotate-[6deg]"
        />
      </div>

      {/* Lower Body: Legs, Greaves & Feet (firmly grounded) */}
      <div className="absolute inset-0 drop-shadow-[0_8px_16px_rgba(0,0,0,0.85)]">
        {/* Viewer-right leg (his left leg braced behind) */}
        <img
          src={ASSETS.heroLegBack}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[47%] top-[45%] w-[29%] h-auto -rotate-[8deg]"
        />
        <img
          src={ASSETS.heroFootL}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[58%] top-[74.5%] w-[19%] h-auto -rotate-[4deg]"
        />
        <img
          src={useGoldenArmor ? ASSETS.heroGreaveGoldL : ASSETS.heroGreaveDarkL}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[53%] top-[61%] w-[24%] h-auto -rotate-[4deg] transition-opacity duration-300"
        />

        {/* Viewer-left leg (his right leg planted forward) */}
        <img
          src={ASSETS.heroLegBack}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[23%] top-[45%] w-[31%] h-auto -scale-x-100 rotate-[14deg]"
        />
        <img
          src={ASSETS.heroFootR}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[29.5%] top-[76.5%] w-[15%] h-auto"
        />
        <img
          src={ASSETS.heroGreaveDarkR}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[20%] top-[61%] w-[25%] h-auto rotate-[4deg]"
        />
      </div>

      {/* Raised Right Arm (viewer-left) & Crackling Gauntlet */}
      <div
        className={`absolute inset-0 ${
          batterySaver
            ? ''
            : activeSurge
              ? 'animate-rig-arm-r-power'
              : 'animate-rig-arm-r'
        }`}
      >
        <img
          src={ASSETS.heroBicepL}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[14%] top-[18%] w-[22%] h-auto -scale-x-100 rotate-[68deg]"
        />
        <img
          src={ASSETS.heroArmWrapR}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[9%] top-[16%] w-[18%] h-auto -rotate-[24deg]"
        />
        <img
          src={ASSETS.heroCuffGoldR}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[5%] top-[13%] w-[16%] h-auto -rotate-[16deg]"
        />
        <img
          src={ASSETS.heroFistMain}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[4%] top-[7%] w-[17%] h-auto -scale-x-100 -rotate-[14deg] drop-shadow-[0_4px_10px_rgba(88,28,135,0.65)]"
        />

        {/* Crackling energy orb & arc directly around raised right fist */}
        {!batterySaver && (
          <>
            <div
              className={`absolute left-[-2%] top-[3%] w-[28%] aspect-square mix-blend-screen transition-transform duration-300 ${
                useGoldenArmor ? 'animate-hero-orb-gold' : 'animate-hero-orb-purple'
              } ${activeSurge ? 'scale-125 opacity-100' : 'scale-95 opacity-85'}`}
              style={{
                backgroundImage: `url(${
                  useGoldenArmor ? ASSETS.heroOrbGoldStrip : ASSETS.heroOrbPurpleStrip
                })`,
              }}
              aria-hidden="true"
            />
            {activeSurge && (
              <div
                className="absolute left-[-5%] top-[1%] w-[34%] aspect-[220/180] mix-blend-screen animate-hero-arc-blue opacity-95"
                style={{ backgroundImage: `url(${ASSETS.heroArcBlueStrip})` }}
                aria-hidden="true"
              />
            )}
          </>
        )}
      </div>

      {/* Torso, Chest Star, Waist Armor & Pauldrons */}
      <div
        className={`absolute inset-0 ${
          batterySaver
            ? ''
            : activeSurge
              ? 'animate-rig-torso-power'
              : 'animate-rig-torso'
        }`}
      >
        {/* Base Blue Hexagon Armor */}
        <img
          src={ASSETS.heroTorsoBlue}
          alt=""
          referrerPolicy="no-referrer"
          className={`absolute left-[27%] top-[21%] w-[44%] h-auto transition-opacity duration-300 ${
            useGoldenArmor ? 'opacity-0' : 'opacity-100'
          }`}
        />
        {/* Golden Powered Hexagon Armor (with glowing cyan runes) */}
        <img
          src={ASSETS.heroTorsoGold}
          alt=""
          referrerPolicy="no-referrer"
          className={`absolute left-[26.8%] top-[20.6%] w-[44.5%] h-auto transition-opacity duration-300 ${
            useGoldenArmor ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Gold Neck Collar */}
        <img
          src={ASSETS.heroCollarGold}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[34%] top-[17%] w-[23%] h-auto"
        />

        {/* 8-Point Golden Chest Star Emblem */}
        <img
          src={ASSETS.heroChestStar}
          alt=""
          referrerPolicy="no-referrer"
          className={`absolute left-[33%] top-[27%] w-[24%] h-auto transition-all duration-300 ${
            activeSurge
              ? 'scale-110 brightness-125 drop-shadow-[0_0_16px_rgba(255,230,90,0.95)]'
              : 'drop-shadow-[0_3px_8px_rgba(0,0,0,0.75)]'
          }`}
        />
        {!batterySaver && activeSurge && (
          <img
            src={ASSETS.heroStarFlare}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute left-[33%] top-[25%] w-[24%] h-auto mix-blend-screen animate-pulse"
          />
        )}

        {/* Waist Sash & Tassets (swaying cloth group) */}
        <div className={`absolute inset-0 ${batterySaver ? '' : 'animate-rig-cloth'}`}>
          <img
            src={ASSETS.heroSashMaroonGold}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute left-[49%] top-[43%] w-[23%] h-auto rotate-[6deg]"
          />
          <img
            src={ASSETS.heroWaistFlapGold}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute left-[21%] top-[42%] w-[25%] h-auto -scale-x-100 -rotate-[8deg]"
          />
          <img
            src={ASSETS.heroTassetCenter}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute left-[34%] top-[46%] w-[23%] h-auto"
          />
        </div>

        {/* Belt Strap & Garuda Belt Buckle */}
        <img
          src={ASSETS.heroBeltStrapNavy}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[29%] top-[41%] w-[37%] h-auto rotate-[2deg]"
        />
        <img
          src={ASSETS.heroBeltBuckle}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[34%] top-[41%] w-[24%] h-auto drop-shadow-[0_3px_8px_rgba(0,0,0,0.8)]"
        />

        {/* Shoulders & Lion-Head Gold Pauldrons */}
        <img
          src={ASSETS.heroShoulderCap}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[24%] top-[19%] w-[20%] h-auto -scale-x-100 -rotate-[10deg]"
        />
        <img
          src={ASSETS.heroPauldronR}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[20%] top-[17%] w-[25%] h-auto -rotate-[8deg]"
        />
        <img
          src={ASSETS.heroShoulderCap}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[54%] top-[19%] w-[21%] h-auto rotate-[10deg]"
        />
        <img
          src={ASSETS.heroPauldronL}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[51%] top-[17%] w-[26%] h-auto rotate-[8deg]"
        />
      </div>

      {/* Head, Face, Mustache, Glowing Eyes & Golden Crown */}
      <div
        className={`absolute inset-0 ${
          batterySaver
            ? ''
            : activeSurge
              ? 'animate-rig-head-power'
              : 'animate-rig-head'
        }`}
      >
        <img
          src={useGoldenArmor ? ASSETS.heroHeadPower : ASSETS.heroHeadIdle}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[31%] top-[5%] w-[30%] h-auto drop-shadow-[0_4px_8px_rgba(0,0,0,0.7)]"
        />
        <img
          src={ASSETS.heroCrownWing}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[31%] top-[2%] w-[7%] h-auto -scale-x-100 -rotate-[8deg]"
        />
        <img
          src={ASSETS.heroCrownWing}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[51%] top-[2%] w-[7%] h-auto rotate-[8deg]"
        />
        <img
          src={ASSETS.heroCrownIron}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[34%] top-[1%] w-[25%] h-auto -rotate-[2deg]"
        />
        <img
          src={ASSETS.heroCrownRuby}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[34%] top-[2%] w-[23%] h-auto -rotate-[2deg]"
        />
      </div>

      {/* Lowered Left Arm (viewer-right) & Swirling Gauntlet Energy */}
      <div
        className={`absolute inset-0 ${
          batterySaver
            ? ''
            : activeSurge
              ? 'animate-rig-arm-l-power'
              : 'animate-rig-arm-l'
        }`}
      >
        <img
          src={ASSETS.heroBicepL}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[57%] top-[24%] w-[25%] h-auto rotate-[20deg]"
        />
        <img
          src={ASSETS.heroArmWrapL}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[60%] top-[33%] w-[20%] h-auto rotate-[14deg]"
        />
        <img
          src={ASSETS.heroCuffGoldL}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[60%] top-[39%] w-[19%] h-auto rotate-[8deg]"
        />
        <img
          src={ASSETS.heroFistSide}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute left-[58%] top-[46%] w-[19%] h-auto rotate-[10deg] drop-shadow-[0_4px_10px_rgba(88,28,135,0.65)]"
        />

        {!batterySaver && (
          <div
            className={`absolute left-[52%] top-[42%] w-[31%] aspect-square mix-blend-screen transition-transform duration-300 ${
              useGoldenArmor ? 'animate-hero-orb-gold' : 'animate-hero-orb-purple'
            } ${activeSurge ? 'scale-125 opacity-100' : 'scale-95 opacity-85'}`}
            style={{
              backgroundImage: `url(${
                useGoldenArmor ? ASSETS.heroOrbGoldStrip : ASSETS.heroOrbPurpleStrip
              })`,
            }}
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );
};
