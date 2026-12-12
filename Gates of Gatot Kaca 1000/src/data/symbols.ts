import { EnvironmentTheme, OrbTier, RegularSymbolId, SymbolDefinition, SymbolId } from '../types/game';

const asset = (relativePath: string) => `${import.meta.env.BASE_URL}${relativePath}`;

export const ASSETS = {
  skyValleyBackdrop: asset('assets/aistudio/3213251325153_838063e3.png'),
  midnightStormBackdrop: asset('assets/aistudio/background_25c7105d.png'),
  goldenMorningBackdrop: asset('assets/aistudio/temple_backdrop_HD_3da99b2f.png'),
  templeColonnade: asset('assets/temple_colonnade_clean.png'),
  boardFrame: asset('assets/board_frame_clean.png'),
  tumbleBoxFrame: asset('assets/tumble_frame.png'),
  tumbleHeaderPlaque: asset('assets/tumble_header_plaque.png'),
  reelGridBg: asset('assets/aistudio/31453213251_410e70af.png'),
  logo: asset('assets/aistudio/logo_46ab2c3d.png'),
  scatterIcon: asset('assets/aistudio/scatter_dc10051b.png'),
  scatterFireStrip: asset('assets/scatter_fire_strip.png'),
  winBorderStrip: asset('assets/win_border_strip.png'),
  burstGoldStrip: asset('assets/burst_gold_strip.png'),
  burstPurpleStrip: asset('assets/burst_purple_strip.png'),
  burstBlueStrip: asset('assets/burst_blue_strip.png'),
  burstCyanStrip: asset('assets/burst_cyan_strip.png'),
  burstRedStrip: asset('assets/burst_red_strip.png'),
  orbArcStrip: asset('assets/orb_arc_strip.png'),
  orbBezelGold: asset('assets/orb_bezel_gold.png'),
  orbGreenStrip: asset('assets/orb_green_tight_strip.png'),
  orbBlueStrip: asset('assets/orb_blue_tight_strip.png'),
  orbPurpleStrip: asset('assets/orb_purple_tight_strip.png'),
  orbRedStrip: asset('assets/orb_red_tight_strip.png'),
  grandOrb: asset('assets/aistudio/351325132515_90d0ab2f.png'),
  lightningGreenStrip: asset('assets/lightning_green_strip.png'),
  lightningBlueStrip: asset('assets/lightning_blue_strip.png'),
  lightningPurpleStrip: asset('assets/lightning_purple_strip.png'),
  lightningRedStrip: asset('assets/lightning_red_strip.png'),
  buyMedallionHollow: asset('assets/buy_medallion_frame_hollow.png'),
  doubleChanceShield: asset('assets/double_chance_shield.png'),
  doubleChancePill: asset('assets/double_chance_pill.png'),
  doubleChanceBtnGreen: asset('assets/double_chance_btn_green.png'),
  parchmentScroll: asset('assets/parchment_scroll.png'),
  btnCheckBlue: asset('assets/btn_check_blue.png'),
  btnXBlue: asset('assets/btn_x_blue.png'),
  buyModalCrown: asset('assets/buy_modal_crown.png'),
  buyModalRing: asset('assets/buy_modal_ring.png'),
  buyModalWingLeft: asset('assets/buy_modal_wing_left.png'),
  buyModalWingRight: asset('assets/buy_modal_wing_right.png'),
  purpleDiscBg: asset('assets/aistudio/3251351458_7ec07e45.png'),
  orbGreen: asset('assets/aistudio/2125158_24ab8bd2.png'),
  orbBlue: asset('assets/aistudio/jdj_a99bc07e.png'),
  orbPurple: asset('assets/aistudio/351432514532415_87b7bd7e.png'),
  orbRed: asset('assets/aistudio/13514531435_3cd19d99.png'),
  coinSpinStrip: asset('assets/coin_spin_strip.png'),
  winTitleNice: asset('assets/win_title_nice.png'),
  winTitleMega: asset('assets/win_title_mega.png'),
  winTitleSuperb: asset('assets/win_title_superb.png'),
  winTitleSensational: asset('assets/win_title_sensational.png'),
  winStarburst: asset('assets/win_starburst.png'),
  winFireStrip: asset('assets/win_fire_strip.png'),
  heroHeadIdle: asset('assets/hero/head_assembled.png'),
  heroHeadPower: asset('assets/hero/head_assembled_power.png'),
  heroHairBack: asset('assets/hero/hair_back.png'),
  heroCrownIron: asset('assets/hero/crown_iron_base.png'),
  heroCrownRuby: asset('assets/hero/crown_ruby.png'),
  heroCrownWing: asset('assets/hero/crown_wing.png'),
  heroTorsoBlue: asset('assets/hero/torso_blue.png'),
  heroTorsoGold: asset('assets/hero/torso_gold.png'),
  heroCollarGold: asset('assets/hero/collar_gold.png'),
  heroChestStar: asset('assets/hero/chest_star.png'),
  heroPauldronL: asset('assets/hero/pauldron_lion_l.png'),
  heroPauldronR: asset('assets/hero/pauldron_lion_r.png'),
  heroShoulderCap: asset('assets/hero/shoulder_cap.png'),
  heroBicepL: asset('assets/hero/bicep_l.png'),
  heroArmWrapL: asset('assets/hero/upper_arm_wrap_l.png'),
  heroArmWrapR: asset('assets/hero/upper_arm_wrap_r.png'),
  heroCuffGoldL: asset('assets/hero/cuff_gold_l.png'),
  heroCuffGoldR: asset('assets/hero/cuff_gold_r.png'),
  heroFistMain: asset('assets/hero/fist_purple_main.png'),
  heroFistSide: asset('assets/hero/fist_purple_side.png'),
  heroBeltStrapNavy: asset('assets/hero/belt_strap_navy.png'),
  heroBeltBuckle: asset('assets/hero/belt_buckle.png'),
  heroTassetCenter: asset('assets/hero/tasset_center.png'),
  heroWaistFlapGold: asset('assets/hero/waist_flap_gold.png'),
  heroSashMaroonGold: asset('assets/hero/sash_maroon_gold.png'),
  heroCapePurple: asset('assets/hero/cape_purple.png'),
  heroLegBack: asset('assets/hero/leg_back.png'),
  heroGreaveDarkL: asset('assets/hero/greave_dark_l.png'),
  heroGreaveDarkR: asset('assets/hero/greave_dark_r.png'),
  heroGreaveGoldL: asset('assets/hero/greave_gold_l.png'),
  heroFootL: asset('assets/hero/foot_l.png'),
  heroFootR: asset('assets/hero/foot_r.png'),
  heroStarFlare: asset('assets/hero/star_flare_white.png'),
  heroArcBlueStrip: asset('assets/hero/hero_arc_blue_strip.png'),
  heroArcGoldStrip: asset('assets/hero/hero_arc_gold_strip.png'),
  heroOrbGoldStrip: asset('assets/hero/hero_orb_gold_strip.png'),
  heroOrbPurpleStrip: asset('assets/hero/hero_orb_purple_strip.png'),
};

export const SYMBOL_DEFINITIONS: Record<SymbolId, SymbolDefinition> = {
  gem_purple: {
    id: 'gem_purple',
    name: 'Permata Ungu',
    image: asset('assets/aistudio/gem_purple_HD_d6f65cb9.png'),
    category: 'low',
    payouts: { tier1: 0.5, tier2: 1.0, tier3: 5.0 },
  },
  gem_red: {
    id: 'gem_red',
    name: 'Permata Merah',
    image: asset('assets/aistudio/gem_red_HD_3e3fdb10.png'),
    category: 'low',
    payouts: { tier1: 0.25, tier2: 0.75, tier3: 2.0 },
  },
  gem_yellow: {
    id: 'gem_yellow',
    name: 'Permata Emas',
    image: asset('assets/aistudio/gem_yellow_HD_cecf0bf0.png'),
    category: 'low',
    payouts: { tier1: 0.4, tier2: 0.9, tier3: 4.0 },
  },
  gem_blue: {
    id: 'gem_blue',
    name: 'Permata Biru',
    image: asset('assets/aistudio/gem_blue_HD_66a5dc4b.png'),
    category: 'low',
    payouts: { tier1: 0.8, tier2: 1.2, tier3: 8.0 },
  },
  gem_green: {
    id: 'gem_green',
    name: 'Permata Hijau',
    image: asset('assets/aistudio/gem_green_HD_1fc6f7ff.png'),
    category: 'low',
    payouts: { tier1: 1.0, tier2: 1.5, tier3: 10.0 },
  },
  amulet: {
    id: 'amulet',
    name: 'Medali Biru',
    image: asset('assets/aistudio/153214532413251453251_f183584f.png'),
    category: 'high',
    payouts: { tier1: 1.5, tier2: 2.0, tier3: 12.0 },
  },
  potion: {
    id: 'potion',
    name: 'Ramuan Sakti',
    image: asset('assets/aistudio/potion_HD_696c4bb8.png'),
    category: 'high',
    payouts: { tier1: 2.0, tier2: 5.0, tier3: 15.0 },
  },
  gold_lion: {
    id: 'gold_lion',
    name: 'Singa Emas',
    image: asset('assets/aistudio/gold_lion_HD_a61d498d.png'),
    category: 'high',
    payouts: { tier1: 2.5, tier2: 10.0, tier3: 25.0 },
  },
  ring: {
    id: 'ring',
    name: 'Cincin Rubi',
    image: asset('assets/aistudio/ring_HD_7fbebde0.png'),
    category: 'high',
    payouts: { tier1: 10.0, tier2: 25.0, tier3: 50.0 },
  },
  scatter: {
    id: 'scatter',
    name: 'Scatter Gatot Kaca',
    image: asset('assets/aistudio/scatter_dc10051b.png'),
    category: 'special',
  },
  multiplier: {
    id: 'multiplier',
    name: 'Orb Pengali',
    image: asset('assets/aistudio/2125158_24ab8bd2.png'),
    category: 'special',
  },
};

export const REGULAR_SYMBOLS: RegularSymbolId[] = [
  'gem_red',
  'gem_yellow',
  'gem_purple',
  'gem_blue',
  'gem_green',
  'amulet',
  'potion',
  'gold_lion',
  'ring',
];

// Weighted distribution favoring lower gems so 8+ cluster wins & cascades feel balanced
export const SYMBOL_WEIGHTS: Record<RegularSymbolId, number> = {
  gem_red: 17,
  gem_yellow: 15.5,
  gem_purple: 14,
  gem_blue: 12.5,
  gem_green: 11.5,
  amulet: 9.5,
  potion: 8.5,
  gold_lion: 7,
  ring: 5.5,
};

export const MULTIPLIER_VALUES: Array<{ value: number; weight: number; tier: OrbTier }> = [
  { value: 2, weight: 30, tier: 'green' },
  { value: 3, weight: 22, tier: 'green' },
  { value: 4, weight: 16, tier: 'green' },
  { value: 5, weight: 14, tier: 'green' },
  { value: 6, weight: 10, tier: 'green' },
  { value: 8, weight: 8, tier: 'green' },
  { value: 10, weight: 7, tier: 'blue' },
  { value: 12, weight: 6, tier: 'blue' },
  { value: 15, weight: 5, tier: 'blue' },
  { value: 20, weight: 4, tier: 'blue' },
  { value: 25, weight: 3.5, tier: 'blue' },
  { value: 50, weight: 2.2, tier: 'purple' },
  { value: 100, weight: 1.2, tier: 'purple' },
  { value: 250, weight: 0.5, tier: 'red' },
  { value: 500, weight: 0.25, tier: 'red' },
  { value: 1000, weight: 0.12, tier: 'red' },
];

export const BET_LEVELS: number[] = [
  200, 400, 800, 1000, 1600, 2000, 4000, 8000, 10000, 20000, 40000, 80000, 120000, 200000, 400000, 800000, 1200000, 1500000,
];

export function formatIDR(amount: number, showDecimals = true): string {
  const fixed = showDecimals ? amount.toFixed(2) : Math.round(amount).toString();
  const [whole, dec] = fixed.split('.');
  const formattedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return showDecimals ? `Rp ${formattedWhole}.${dec}` : `Rp ${formattedWhole}`;
}

export function getOrbTier(value: number): OrbTier {
  if (value >= 250) return 'red';
  if (value >= 50) return 'purple';
  if (value >= 10) return 'blue';
  return 'green';
}

export interface EnvironmentThemeConfig {
  id: EnvironmentTheme;
  label: string;
  skyBackdrop: string;
  swatchClass: string;
}

export const ENVIRONMENT_THEMES: EnvironmentThemeConfig[] = [
  {
    id: 'sunset_valley',
    label: 'Sunset Valley',
    skyBackdrop: ASSETS.skyValleyBackdrop,
    swatchClass: 'from-pink-400 via-purple-400 to-amber-300',
  },
  {
    id: 'midnight_storm',
    label: 'Midnight Storm',
    skyBackdrop: ASSETS.midnightStormBackdrop,
    swatchClass: 'from-indigo-900 via-blue-700 to-cyan-300',
  },
  {
    id: 'golden_morning',
    label: 'Golden Morning',
    skyBackdrop: ASSETS.goldenMorningBackdrop,
    swatchClass: 'from-sky-400 via-amber-300 to-yellow-200',
  },
];

