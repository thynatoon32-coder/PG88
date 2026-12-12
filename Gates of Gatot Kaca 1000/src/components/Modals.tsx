import React, { useEffect, useState } from 'react';
import {
  ExternalLink,
  Info,
  Menu,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  ASSETS,
  BET_LEVELS,
  ENVIRONMENT_THEMES,
  REGULAR_SYMBOLS,
  SYMBOL_DEFINITIONS,
  formatIDR,
} from '../data/symbols';
import { EnvironmentTheme, SessionStats, WinTier } from '../types/game';
import { soundEngine } from '../utils/sound';

/* ============================================================================
   1. BUY FREE SPIN MODAL (Matches image_212bd19c.png)
   ============================================================================ */
interface BuyFreeSpinModalProps {
  isOpen: boolean;
  price: number;
  baseBet: number;
  credit: number;
  canDecreaseBet: boolean;
  canIncreaseBet: boolean;
  onStepBet: (delta: number) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export const BuyFreeSpinModal: React.FC<BuyFreeSpinModalProps> = ({
  isOpen,
  price,
  baseBet,
  credit,
  canDecreaseBet,
  canIncreaseBet,
  onStepBet,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;
  const canAfford = credit >= price;

  return (
    <div className="absolute left-[22.4%] top-[7.8%] w-[55.2%] h-[78.2%] z-30 flex flex-col items-center justify-center overflow-hidden rounded-lg">
      {/* Warm Golden-Crimson Radial Backdrop over reels */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(234,88,12,0.86)_0%,rgba(154,52,18,0.72)_55%,rgba(42,10,12,0.88)_100%)] backdrop-blur-[1.5px]" />

      {/* Ornate Golden Circular Frame + Crown + Wings + Purple Mandala Disc */}
      <div className="relative z-10 w-[56%] aspect-square flex flex-col items-center justify-center">
        {/* Top Golden Crown Accent */}
        <img
          src={ASSETS.buyModalCrown}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute -top-[16%] left-[12%] w-[76%] h-auto z-30 pointer-events-none drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]"
        />

        {/* Left & Right Golden Scroll Wings */}
        <img
          src={ASSETS.buyModalWingLeft}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute -left-[9%] top-[20%] w-[26%] h-auto z-10 pointer-events-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]"
        />
        <img
          src={ASSETS.buyModalWingRight}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute -right-[9%] top-[20%] w-[26%] h-auto z-10 pointer-events-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]"
        />

        {/* Dark Purple Carved Stone Center Circle framed by Gold Ring Sprite */}
        <div className="relative w-[88%] aspect-square flex items-center justify-center text-center">
          <div className="relative w-[88%] h-[88%] rounded-full overflow-hidden flex flex-col items-center justify-center bg-[#1e123b] shadow-[inset_0_0_24px_rgba(0,0,0,0.9)]">
            <img
              src={ASSETS.purpleDiscBg}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-95 pointer-events-none"
            />
            <div className="relative z-10 px-3 flex flex-col items-center">
              <span
                className="font-display font-black text-[clamp(16px,2.4vw,38px)] leading-none text-[#7dd3fc] tracking-wide"
                style={{
                  textShadow:
                    '-2px -2px 0 #0c1e3a, 2px -2px 0 #0c1e3a, -2px 2px 0 #0c1e3a, 2px 2px 0 #0c1e3a, 0 4px 8px rgba(0,0,0,0.95)',
                }}
              >
                BELI
              </span>
              <span
                className="mt-0.5 font-display font-black text-[clamp(14px,2.1vw,34px)] leading-none text-[#7dd3fc] tracking-wide whitespace-nowrap"
                style={{
                  textShadow:
                    '-2px -2px 0 #0c1e3a, 2px -2px 0 #0c1e3a, -2px 2px 0 #0c1e3a, 2px 2px 0 #0c1e3a, 0 4px 8px rgba(0,0,0,0.95)',
                }}
              >
                SPIN GRATIS
              </span>
              <span
                className="mt-2 font-extrabold text-[clamp(18px,2.7vw,44px)] leading-none text-[#fde047] tabular-nums whitespace-nowrap"
                style={{
                  textShadow:
                    '-2px -2px 0 #451a03, 2px -2px 0 #451a03, -2px 2px 0 #451a03, 2px 2px 0 #451a03, 0 4px 10px rgba(0,0,0,0.95)',
                }}
              >
                {formatIDR(price, false)}
              </span>
              {!canAfford && (
                <span className="mt-1.5 text-[clamp(8px,0.8vw,12px)] font-bold text-red-300 bg-black/70 px-2 py-0.5 rounded">
                  Kredit tidak mencukupi
                </span>
              )}
            </div>
          </div>

          <img
            src={ASSETS.buyModalRing}
            alt=""
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 w-full h-full object-contain z-20 drop-shadow-[0_0_24px_rgba(250,204,21,0.75)]"
          />
        </div>

        {/* Bottom Authentic Blue-Gold X & Check Action Buttons */}
        <div className="relative -mt-[11%] z-30 flex items-center justify-center gap-6 w-[76%]">
          <button
            type="button"
            onMouseEnter={() => soundEngine.playHoverClick()}
            onClick={() => {
              soundEngine.playButtonClick();
              onCancel();
            }}
            aria-label="Batal Beli Spin Gratis"
            className="w-[clamp(44px,5.2vw,78px)] h-[clamp(38px,4.5vw,68px)] flex items-center justify-center drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)] hover:brightness-115 hover:scale-105 active:scale-95 transition cursor-pointer"
          >
            <img
              src={ASSETS.btnXBlue}
              alt="Batal"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </button>

          <button
            type="button"
            disabled={!canAfford}
            onMouseEnter={() => soundEngine.playHoverClick()}
            onClick={() => {
              soundEngine.playButtonClick();
              onConfirm();
            }}
            aria-label="Konfirmasi Beli Spin Gratis"
            className="w-[clamp(44px,5.2vw,78px)] h-[clamp(38px,4.5vw,68px)] flex items-center justify-center drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)] hover:brightness-115 hover:scale-105 active:scale-95 transition disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <img
              src={ASSETS.btnCheckBlue}
              alt="Konfirmasi"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </button>
        </div>
      </div>

      {/* Bottom Total Bet Adjuster Bar inside Buy Modal */}
      <div className="relative z-10 mt-3 flex flex-col items-center">
        <div className="text-[clamp(8px,0.85vw,13px)] font-black tracking-wider text-white text-stroke-dark uppercase mb-1">
          TOTAL TARUHAN
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={!canDecreaseBet}
            onMouseEnter={() => soundEngine.playHoverClick()}
            onClick={() => onStepBet(-1)}
            aria-label="Kurangi Taruhan"
            className="w-[clamp(24px,2.3vw,36px)] h-[clamp(24px,2.3vw,36px)] rounded-full border-2 border-white/80 bg-black/75 text-white font-black text-[clamp(14px,1.4vw,22px)] flex items-center justify-center hover:border-[#ffe36e] active:scale-95 transition disabled:opacity-40 cursor-pointer"
          >
            −
          </button>
          <div className="min-w-[clamp(82px,8.5vw,136px)] rounded-md border border-white/55 bg-black/80 px-3 py-1 text-center font-extrabold text-[clamp(10px,1.05vw,16px)] text-white tabular-nums">
            {formatIDR(baseBet, true)}
          </div>
          <button
            type="button"
            disabled={!canIncreaseBet}
            onMouseEnter={() => soundEngine.playHoverClick()}
            onClick={() => onStepBet(1)}
            aria-label="Tambah Taruhan"
            className="w-[clamp(24px,2.3vw,36px)] h-[clamp(24px,2.3vw,36px)] rounded-full border-2 border-white/80 bg-black/75 text-white font-black text-[clamp(14px,1.4vw,22px)] flex items-center justify-center hover:border-[#ffe36e] active:scale-95 transition disabled:opacity-40 cursor-pointer"
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. 7-PAGE PAYTABLE / RULES MODAL (Matches image_41e06095 .. image_7a0253ea)
   ============================================================================ */
interface PaytableModalProps {
  isOpen: boolean;
  baseBet: number;
  onClose: () => void;
}

const GreenArrowIcon: React.FC<{ direction: 'left' | 'right' }> = ({ direction }) => (
  <svg viewBox="0 0 36 36" className="w-[clamp(22px,2.4vw,34px)] h-[clamp(22px,2.4vw,34px)] drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
    <defs>
      <linearGradient id={`limeGrad-${direction}`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#a3e635" />
        <stop offset="100%" stopColor="#4d7c0f" />
      </linearGradient>
    </defs>
    {direction === 'left' ? (
      <polygon points="6,18 28,4 28,32" fill={`url(#limeGrad-${direction})`} stroke="#ecfccb" strokeWidth="1.5" strokeLinejoin="round" />
    ) : (
      <polygon points="30,18 8,4 8,32" fill={`url(#limeGrad-${direction})`} stroke="#ecfccb" strokeWidth="1.5" strokeLinejoin="round" />
    )}
  </svg>
);

const GreenCloseIcon: React.FC = () => (
  <svg viewBox="0 0 36 36" className="w-[clamp(22px,2.4vw,34px)] h-[clamp(22px,2.4vw,34px)] drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
    <defs>
      <linearGradient id="limeCloseGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#a3e635" />
        <stop offset="100%" stopColor="#4d7c0f" />
      </linearGradient>
    </defs>
    <path
      d="M7 7 L14 7 L18 12 L22 7 L29 7 L22 18 L29 29 L22 29 L18 23 L14 29 L7 29 L14 18 Z"
      fill="url(#limeCloseGrad)"
      stroke="#ecfccb"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </svg>
);

export const PaytableModal: React.FC<PaytableModalProps> = ({ isOpen, baseBet, onClose }) => {
  const [page, setPage] = useState<number>(1);

  useEffect(() => {
    if (isOpen) setPage(1);
  }, [isOpen]);

  if (!isOpen) return null;

  const highSymbols = (['ring', 'gold_lion', 'potion', 'amulet'] as const).map((id) => SYMBOL_DEFINITIONS[id]);
  const gemSymbols = (['gem_green', 'gem_blue', 'gem_purple', 'gem_yellow', 'gem_red'] as const).map(
    (id) => SYMBOL_DEFINITIONS[id]
  );

  return (
    <div className="absolute left-[22.4%] top-[7.8%] w-[55.2%] h-[78.2%] z-30 flex flex-col justify-between bg-black/88 text-white rounded-lg px-[3.5%] py-[2.6%] overflow-hidden">
      {/* Top-right thin X button */}
      <button
        type="button"
        onMouseEnter={() => soundEngine.playHoverClick()}
        onClick={() => {
          soundEngine.playButtonClick();
          onClose();
        }}
        aria-label="Tutup informasi"
        className="absolute right-[2.5%] top-[3%] z-20 p-1 text-white/85 hover:text-[#ffe869] transition cursor-pointer"
      >
        <X className="w-[clamp(18px,2vw,28px)] h-[clamp(18px,2vw,28px)] stroke-[1.75]" />
      </button>

      {/* Main Page Content */}
      <div className="flex-1 flex flex-col justify-center overflow-y-auto custom-scroll pr-1">
        {page === 1 && (
          <div className="flex flex-col items-center text-center space-y-[1.8%]">
            <h2 className="font-bold text-[clamp(11px,1.2vw,18px)] tracking-wide text-white uppercase">
              ATURAN GAME
            </h2>
            <p className="text-[clamp(8px,0.85vw,13px)] text-slate-200 max-w-[90%] leading-snug">
              Simbol dibayar di mana saja di layar. Total jumlah simbol yang sama di layar di akhir spin menentukan nilai kemenangan.
            </p>

            {/* Row 1: 4 High-Pay Symbols */}
            <div className="grid grid-cols-4 gap-2 w-full pt-1">
              {highSymbols.map((def) => (
                <div key={def.id} className="flex flex-col items-center">
                  <img
                    src={def.image}
                    alt={def.name}
                    referrerPolicy="no-referrer"
                    className="w-[clamp(28px,4vw,58px)] h-[clamp(28px,4vw,58px)] object-contain mb-1"
                  />
                  <div className="text-[clamp(7px,0.74vw,11.5px)] font-semibold leading-tight tabular-nums text-white">
                    <div>12 - 30 {formatIDR(baseBet * def.payouts!.tier3, true)}</div>
                    <div>10 - 11 {formatIDR(baseBet * def.payouts!.tier2, true)}</div>
                    <div>8 - 9 {formatIDR(baseBet * def.payouts!.tier1, true)}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Row 2: 5 Gem Symbols */}
            <div className="grid grid-cols-5 gap-1.5 w-full pt-1">
              {gemSymbols.map((def) => (
                <div key={def.id} className="flex flex-col items-center">
                  <img
                    src={def.image}
                    alt={def.name}
                    referrerPolicy="no-referrer"
                    className="w-[clamp(24px,3.3vw,48px)] h-[clamp(24px,3.3vw,48px)] object-contain mb-1"
                  />
                  <div className="text-[clamp(6.5px,0.7vw,11px)] font-semibold leading-tight tabular-nums text-white">
                    <div>12 - 30 {formatIDR(baseBet * def.payouts!.tier3, true)}</div>
                    <div>10 - 11 {formatIDR(baseBet * def.payouts!.tier2, true)}</div>
                    <div>8 - 9 {formatIDR(baseBet * def.payouts!.tier1, true)}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Row 3: SCATTER */}
            <div className="flex items-center justify-center gap-3 pt-1">
              <div className="text-right text-[clamp(7.5px,0.8vw,12px)] font-bold leading-tight tabular-nums">
                <div>6 {formatIDR(baseBet * 100, true)}</div>
                <div>5 {formatIDR(baseBet * 5, true)}</div>
                <div>4 {formatIDR(baseBet * 3, true)}</div>
              </div>
              <img
                src={ASSETS.scatterIcon}
                alt="Scatter"
                referrerPolicy="no-referrer"
                className="w-[clamp(38px,4.8vw,70px)] h-[clamp(38px,4.8vw,70px)] object-contain shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.9)]"
              />
              <div className="text-left text-[clamp(7.5px,0.78vw,12px)] text-slate-200 leading-snug">
                <div>Ini simbol SCATTER.</div>
                <div>Simbol SCATTER ada di semua reel.</div>
                <div>SCATTER dibayar di sembarang posisi.</div>
              </div>
            </div>
          </div>
        )}

        {page === 2 && (
          <div className="flex flex-col items-center text-center space-y-[2.2%]">
            <h2 className="font-bold text-[clamp(11px,1.2vw,18px)] tracking-wide text-white uppercase">
              FITUR TUMBLE
            </h2>
            <div className="space-y-1.5 text-[clamp(8px,0.84vw,13px)] text-slate-200 max-w-[92%] leading-snug">
              <p>
                FITUR TUMBLE artinya bahwa setelah setiap spin, kombinasi yang menang dibayar dan semua simbol yang menang menghilang. Simbol tersisa menghilang di bawah layar dan posisi kosong diganti dengan simbol yang berasal dari atas.
              </p>
              <p>
                Tumbling akan berlanjut hingga tak muncul lagi kombinasi pemenang sebagai hasil dari tumble. Tidak ada batas jumlah tumble yang mungkin.
              </p>
              <p>
                Semua kemenangan ditambahkan ke saldo pemain setelah semua tumble dari spin dasar telah dimainkan.
              </p>
            </div>

            {/* 5 Multiplier Orbs Showcase matching image_76366d30.png */}
            <div className="flex items-center justify-center gap-[3.5%] py-1">
              <img src={ASSETS.orbGreen} alt="Orb Hijau" referrerPolicy="no-referrer" className="w-[clamp(32px,4.5vw,66px)] h-[clamp(32px,4.5vw,66px)] object-contain" />
              <img src={ASSETS.orbBlue} alt="Orb Biru" referrerPolicy="no-referrer" className="w-[clamp(32px,4.5vw,66px)] h-[clamp(32px,4.5vw,66px)] object-contain" />
              <img src={ASSETS.orbPurple} alt="Orb Ungu" referrerPolicy="no-referrer" className="w-[clamp(32px,4.5vw,66px)] h-[clamp(32px,4.5vw,66px)] object-contain" />
              <img src={ASSETS.orbRed} alt="Orb Merah" referrerPolicy="no-referrer" className="w-[clamp(32px,4.5vw,66px)] h-[clamp(32px,4.5vw,66px)] object-contain" />
              <img src={ASSETS.grandOrb} alt="Orb Agung" referrerPolicy="no-referrer" className="w-[clamp(36px,5vw,74px)] h-[clamp(36px,5vw,74px)] object-contain" />
            </div>

            <div className="space-y-1.5 text-[clamp(8px,0.84vw,13px)] text-slate-200 max-w-[92%] leading-snug">
              <p>
                Ini adalah simbol pengali. Muncul di semua reel dan dapat diraih secara acak selama pemutaran dan runtuhan di permainan dasar maupun MEMUTAR GRATIS.
              </p>
              <p>Setiap kali ada simbol PENGALI diraih, simbol itu membawa nilai pengali acak dari 2x hingga 1000x.</p>
              <p>
                Ketika urutan runtuhan berakhir, nilai semua simbol PENGALI di layar ditambahkan seluruhnya dan total kemenangan urutan itu dikalikan dengan nilai akhir.
              </p>
            </div>
          </div>
        )}

        {page === 3 && (
          <div className="flex flex-col items-center text-center space-y-[2%]">
            <h2 className="font-bold text-[clamp(11px,1.2vw,18px)] tracking-wide text-white uppercase">
              ATURAN SPIN GRATIS
            </h2>
            <div className="space-y-1 text-[clamp(7.5px,0.8vw,12px)] text-slate-200 max-w-[94%] leading-snug">
              <p>FITUR MEMUTAR GRATIS diberikan ketika 4 atau lebih simbol SCATTER diraih di mana saja di layar.</p>
              <p>Ronde itu dimulai dengan 15 memutar gratis.</p>
              <p>
                Selama ronde MEMUTAR GRATIS, setiap kali ada simbol PENGALI diraih dan pemutaran menghasilkan kemenangan, nilai PENGALI ditambahkan ke total pengali. Untuk seluruh durasi ronde itu, setiap kali ada simbol PENGALI baru yang diraih dan menghasilkan kemenangan, nilai total pengali juga digunakan untuk mengalikan kemenangan.
              </p>
              <p>Tiap kali 3 simbol SCATTER atau lebih diperoleh selama RONDE SPIN GRATIS, 5 spin gratis tambahan diberikan.</p>
              <p>Reel spesial dimainkan selama PUTARAN SPIN GRATIS.</p>
            </div>

            <h3 className="font-bold text-[clamp(10px,1.1vw,16px)] tracking-wide text-white uppercase pt-1">
              TARUHAN ANTE
            </h3>
            <div className="space-y-0.5 text-[clamp(7.5px,0.8vw,12px)] text-slate-200 max-w-[94%] leading-snug">
              <p>Pemain memiliki opsi untuk memilih pengali taruhan. Tergantung taruhan yang dipilih, game akan berperilaku berbeda:</p>
              <p>
                Pengali taruhan 25x - peluang menang spin gratis secara alami digandakan. Lebih banyak simbol SCATTER muncul di reel. FITUR PEMBELIAN SPIN GRATIS dinonaktifkan.
              </p>
              <p>Pengali taruhan 20x - memberi kemampuan membeli RONDE SPIN GRATIS dengan membayar nilai 100x taruhan dasar.</p>
            </div>

            <h3 className="font-bold text-[clamp(10px,1.1vw,16px)] tracking-wide text-white uppercase pt-1">
              BELI SPIN GRATIS
            </h3>
            <p className="text-[clamp(7.5px,0.8vw,12px)] text-slate-200 max-w-[94%] leading-snug">
              RONDE MEMUTAR GRATIS dapat langsung dipicu dari permainan dasar dengan membeli sebesar 100x taruhan dasar saat ini. Ketika fitur 25x taruhan ante diaktifkan, maka fitur BELI MEMUTAR GRATIS dinonaktifkan.
            </p>
          </div>
        )}

        {page === 4 && (
          <div className="flex flex-col items-center text-center space-y-[2%]">
            <h2 className="font-bold text-[clamp(11px,1.2vw,18px)] tracking-wide text-white uppercase">
              ATURAN GAME
            </h2>
            <div className="flex items-center justify-center gap-1.5 text-[clamp(8.5px,0.9vw,13px)] font-extrabold text-[#ffe678]">
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>VOLATILITAS TINGGI</span>
            </div>
            <div className="space-y-1.5 text-[clamp(8px,0.84vw,13px)] text-slate-200 max-w-[92%] leading-snug">
              <p>
                Game dengan volatilitas tinggi rata-rata tidak begitu sering membayar tapi kesempatan menang besar dalam jangka waktu pendek lebih tinggi.
              </p>
              <p>Simbol dibayar di mana saja. Semua kemenangan dikalikan dengan taruhan dasar.</p>
              <p>Saat menang dengan banyak simbol, semua kemenangan ditambahkan ke total kemenangan.</p>
              <p>Kemenangan spin gratis diberikan kepada pemain setelah ronde selesai.</p>
              <p>Tombol SPASI dan ENTER di keyboard bisa digunakan untuk memulai dan menghentikan spin.</p>
              <p className="pt-1 font-semibold text-white">RTP teoritis game ini adalah 96.50 %</p>
              <p>RTP permainan ini saat menggunakan &quot;TARUHAN ANTE&quot; adalah 96.50%</p>
              <p>RTP permainan ini saat menggunakan &quot;BELI SPIN GRATIS&quot; adalah 96.49%</p>
              <p className="pt-1 font-bold text-white tabular-nums">
                TARUHAN MINIMAL: {formatIDR(BET_LEVELS[0], true)}
                <br />
                TARUHAN MAKSIMAL: {formatIDR(BET_LEVELS[BET_LEVELS.length - 1], true)}
              </p>
              <p className="text-slate-300">Malfungsi membatalkan semua bayaran dan permainan.</p>
            </div>
          </div>
        )}

        {page === 5 && (
          <div className="flex flex-col items-center text-center space-y-[1.8%]">
            <h2 className="font-bold text-[clamp(11px,1.2vw,18px)] tracking-wide text-white uppercase">
              CARA BERMAIN
            </h2>
            <div className="space-y-1 text-[clamp(8px,0.82vw,12.5px)] text-slate-200 max-w-[92%] leading-snug">
              <p>Klik tombol (+) atau (−) untuk mengubah nilai taruhan dan membuka menu taruhan.</p>
              <p>Pilih taruhan yang ingin Anda gunakan dalam game. Tekan tombol SPIN untuk bermain.</p>
            </div>

            <h3 className="font-bold text-[clamp(10px,1.1vw,16px)] tracking-wide text-white uppercase pt-1">
              ANTARMUKA PERMAINAN UTAMA
            </h3>
            <div className="space-y-1.5 text-[clamp(7.5px,0.8vw,12px)] text-slate-200 max-w-[92%] leading-snug">
              <div className="flex items-center justify-center gap-2">
                <span className="inline-flex w-5 h-5 rounded-full border border-white/80 items-center justify-center">
                  <Menu className="w-3 h-3" />
                </span>
                <span>membuka menu PENGATURAN yang berisi pengaturan yang memengaruhi cara game dimainkan.</span>
              </div>
              <div className="flex items-center justify-center gap-2">
                <span className="inline-flex w-5 h-5 rounded-full border border-white/80 items-center justify-center">
                  <Volume2 className="w-3 h-3" />
                </span>
                <span>menyalakan dan mematikan suara serta menyesuaikan volume permainan.</span>
              </div>
              <div className="flex items-center justify-center gap-2">
                <span className="inline-flex w-5 h-5 rounded-full border border-white/80 items-center justify-center">
                  <Info className="w-3 h-3" />
                </span>
                <span>membuka halaman informasi dan tabel pembayaran.</span>
              </div>
              <p>Label KREDIT dan TARUHAN menampilkan saldo terkini dan total taruhan terkini.</p>
              <p>Tombol (+) dan (−) menambah atau mengurangi taruhan terkini.</p>
              <p>Tombol PUTAR memulai putaran permainan; tombol MAIN OTOMATIS membuka menu main otomatis.</p>
            </div>
          </div>
        )}

        {page === 6 && (
          <div className="flex flex-col items-center text-center space-y-[2%]">
            <h2 className="font-bold text-[clamp(11px,1.2vw,18px)] tracking-wide text-white uppercase">
              MENU PENGATURAN
            </h2>
            <div className="space-y-1 text-[clamp(7.5px,0.8vw,12px)] text-slate-200 max-w-[92%] leading-snug">
              <p>PENGHEMAT BATERAI - mengurangi kecepatan animasi untuk menghemat daya.</p>
              <p>MUSIK LATAR - menyalakan dan mematikan musik latar di game.</p>
              <p>EFEK SUARA - menyalakan dan mematikan efek suara game.</p>
              <p>RIWAYAT PERMAINAN - membuka ringkasan riwayat putaran &amp; isi ulang kredit virtual.</p>
            </div>

            <h3 className="font-bold text-[clamp(10px,1.1vw,16px)] tracking-wide text-white uppercase pt-1">
              LAYAR INFORMASI
            </h3>
            <p className="text-[clamp(7.5px,0.8vw,12px)] text-slate-200 max-w-[92%] leading-snug">
              Gunakan panah kiri dan kanan untuk menggulir di antara halaman informasi, serta tombol silang hijau untuk menutup layar informasi.
            </p>

            <h3 className="font-bold text-[clamp(10px,1.1vw,16px)] tracking-wide text-white uppercase pt-1">
              MENU TARUHAN
            </h3>
            <div className="space-y-1 text-[clamp(7.5px,0.8vw,12px)] text-slate-200 max-w-[92%] leading-snug">
              <p>Taruhan dasar adalah jumlah taruhan sebelum peningkatan terkait fitur.</p>
              <p>
                Jumlah kemenangan maksimal dibatasi pada 15000X taruhan. Jika total kemenangan suatu ronde mencapai 15000X taruhan, ronde langsung berakhir dan kemenangan diberikan hingga batas tersebut.
              </p>
            </div>
          </div>
        )}

        {page === 7 && (
          <div className="flex flex-col items-center text-center space-y-[3%]">
            <h2 className="font-bold text-[clamp(11px,1.2vw,18px)] tracking-wide text-white uppercase">
              MAIN OTOMATIS
            </h2>
            <div className="space-y-2 text-[clamp(8.5px,0.92vw,14px)] text-slate-200 max-w-[90%] leading-relaxed">
              <p>Klik tombol MAIN OTOMATIS untuk memilih jumlah putaran otomatis dan memulai permainan otomatis.</p>
              <p>Opsi LEWATI LAYAR otomatis melewati perkenalan fitur dan mengakhiri layar setelah periode waktu singkat.</p>
              <p>Klik tombol BERHENTI kapan saja untuk menghentikan mode Main Otomatis.</p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Bar: Lime-Green < X > Navigation + Halaman X/7 */}
      <div className="relative z-10 pt-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onMouseEnter={() => soundEngine.playHoverClick()}
            onClick={() => {
              soundEngine.playButtonClick();
              setPage((p) => (p <= 1 ? 7 : p - 1));
            }}
            aria-label="Halaman Sebelumnya"
            className="hover:scale-110 active:scale-95 transition cursor-pointer"
          >
            <GreenArrowIcon direction="left" />
          </button>
          <button
            type="button"
            onMouseEnter={() => soundEngine.playHoverClick()}
            onClick={() => {
              soundEngine.playButtonClick();
              onClose();
            }}
            aria-label="Tutup"
            className="hover:scale-110 active:scale-95 transition cursor-pointer"
          >
            <GreenCloseIcon />
          </button>
          <button
            type="button"
            onMouseEnter={() => soundEngine.playHoverClick()}
            onClick={() => {
              soundEngine.playButtonClick();
              setPage((p) => (p >= 7 ? 1 : p + 1));
            }}
            aria-label="Halaman Berikutnya"
            className="hover:scale-110 active:scale-95 transition cursor-pointer"
          >
            <GreenArrowIcon direction="right" />
          </button>
        </div>

        <div className="text-[clamp(8px,0.88vw,13px)] font-bold text-slate-200 tabular-nums">
          Halaman {page}/7
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   3. PENGATURAN SISTEM MODAL (Matches image_0b1d8688.png)
   ============================================================================ */
interface SettingsModalProps {
  isOpen: boolean;
  actualBet: number;
  canDecreaseBet: boolean;
  canIncreaseBet: boolean;
  batterySaver: boolean;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  showPromo: boolean;
  environmentTheme: EnvironmentTheme;
  stats: SessionStats;
  onStepBet: (delta: number) => void;
  onToggleBatterySaver: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onTogglePromo: () => void;
  onChangeTheme: (theme: EnvironmentTheme) => void;
  onResetCredit: (amount: number) => void;
  onClose: () => void;
}

const PragmaticSwitch: React.FC<{ checked: boolean; onClick: () => void; label: string }> = ({
  checked,
  onClick,
  label,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onMouseEnter={() => soundEngine.playHoverClick()}
    onClick={onClick}
    className={`relative shrink-0 w-[clamp(38px,4.2vw,60px)] h-[clamp(20px,2.2vw,32px)] rounded-[4px] p-[2px] transition-colors cursor-pointer flex items-center ${
      checked ? 'bg-[#00a651] justify-end' : 'bg-[#646464] justify-start'
    }`}
  >
    <span className="h-full aspect-square rounded-[3px] bg-white shadow flex items-center justify-center gap-[2px]">
      <span className="w-[1.5px] h-[48%] bg-slate-300 rounded-full" />
      <span className="w-[1.5px] h-[48%] bg-slate-300 rounded-full" />
      <span className="w-[1.5px] h-[48%] bg-slate-300 rounded-full" />
    </span>
  </button>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  actualBet,
  canDecreaseBet,
  canIncreaseBet,
  batterySaver,
  musicEnabled,
  sfxEnabled,
  showPromo,
  environmentTheme,
  stats,
  onStepBet,
  onToggleBatterySaver,
  onToggleMusic,
  onToggleSfx,
  onTogglePromo,
  onChangeTheme,
  onResetCredit,
  onClose,
}) => {
  const [showHistorySub, setShowHistorySub] = useState(false);

  useEffect(() => {
    if (isOpen) setShowHistorySub(false);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="absolute left-[22.4%] top-[7.8%] w-[55.2%] h-[78.2%] z-30 flex flex-col justify-between bg-black/88 text-white rounded-lg px-[4.8%] py-[3%] overflow-hidden">
      {/* Header */}
      <div className="relative flex items-center justify-center shrink-0">
        <h2 className="font-bold text-[clamp(11px,1.25vw,19px)] tracking-wide text-[#eab308] uppercase">
          {showHistorySub ? 'RIWAYAT & KREDIT VIRTUAL' : 'PENGATURAN SISTEM'}
        </h2>
        <button
          type="button"
          onMouseEnter={() => soundEngine.playHoverClick()}
          onClick={() => {
            soundEngine.playButtonClick();
            onClose();
          }}
          aria-label="Tutup pengaturan"
          className="absolute right-[-2.5%] top-[-20%] p-1 text-white/85 hover:text-[#ffe869] transition cursor-pointer"
        >
          <X className="w-[clamp(18px,2vw,28px)] h-[clamp(18px,2vw,28px)] stroke-[1.75]" />
        </button>
      </div>

      {!showHistorySub ? (
        <div className="flex-1 flex flex-col justify-evenly min-h-0 py-1">
          <div className="grid grid-cols-2 gap-[6%] items-center">
            {/* Left Column: History + Total Taruhan */}
            <div className="flex flex-col justify-center space-y-[9%]">
              <div>
                <div className="h-[1px] bg-white/20 mb-2" />
                <button
                  type="button"
                  onMouseEnter={() => soundEngine.playHoverClick()}
                  onClick={() => {
                    soundEngine.playButtonClick();
                    setShowHistorySub(true);
                  }}
                  className="w-full flex items-center justify-between text-left text-[clamp(8.5px,0.95vw,14px)] font-bold text-slate-300 hover:text-[#ffe869] transition py-0.5 cursor-pointer"
                >
                  <span>RIWAYAT PERMAINAN</span>
                  <ExternalLink className="w-[clamp(13px,1.35vw,20px)] h-[clamp(13px,1.35vw,20px)]" />
                </button>
                <div className="h-[1px] bg-white/20 mt-2" />
              </div>

              <div className="flex flex-col items-center">
                <div className="text-[clamp(9px,1vw,15px)] font-black tracking-wide text-white uppercase mb-1.5">
                  TOTAL TARUHAN
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={!canDecreaseBet}
                    onMouseEnter={() => soundEngine.playHoverClick()}
                    onClick={() => onStepBet(-1)}
                    aria-label="Kurangi Taruhan"
                    className="w-[clamp(24px,2.5vw,38px)] h-[clamp(24px,2.5vw,38px)] rounded-full bg-white text-black font-black text-[clamp(14px,1.6vw,24px)] flex items-center justify-center shadow hover:brightness-95 active:scale-95 transition disabled:opacity-40 cursor-pointer"
                  >
                    −
                  </button>
                  <div className="min-w-[clamp(84px,8.6vw,136px)] rounded-md border border-white/40 bg-[#1a1a1a] px-2.5 py-1 text-center font-extrabold text-[clamp(10px,1.05vw,16px)] text-white tabular-nums">
                    {formatIDR(actualBet, true)}
                  </div>
                  <button
                    type="button"
                    disabled={!canIncreaseBet}
                    onMouseEnter={() => soundEngine.playHoverClick()}
                    onClick={() => onStepBet(1)}
                    aria-label="Tambah Taruhan"
                    className="w-[clamp(24px,2.5vw,38px)] h-[clamp(24px,2.5vw,38px)] rounded-full bg-[#00a651] text-white font-black text-[clamp(14px,1.6vw,24px)] flex items-center justify-center shadow hover:brightness-110 active:scale-95 transition disabled:opacity-40 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: 4 Pragmatic Switches */}
            <div className="flex flex-col justify-center space-y-[4.5%]">
              <div className="flex items-center justify-between gap-2">
                <div className="leading-tight">
                  <div className="font-black text-[clamp(8px,0.9vw,13.5px)] text-white">PENGHEMAT BATERAI</div>
                  <div className="text-[clamp(6px,0.64vw,9.5px)] text-slate-300 font-semibold">
                    HEMAT BATERAI DENGAN MENGURANGI KECEPATAN ANIMASI
                  </div>
                </div>
                <PragmaticSwitch
                  checked={batterySaver}
                  onClick={onToggleBatterySaver}
                  label="Penghemat Baterai"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="leading-tight">
                  <div className="font-black text-[clamp(8px,0.9vw,13.5px)] text-white">MUSIK LATAR</div>
                  <div className="text-[clamp(6px,0.64vw,9.5px)] text-slate-300 font-semibold">
                    AKTIFKAN ATAU NONAKTIFKAN MUSIK PERMAINAN
                  </div>
                </div>
                <PragmaticSwitch
                  checked={musicEnabled}
                  onClick={onToggleMusic}
                  label="Musik Latar"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="leading-tight">
                  <div className="font-black text-[clamp(8px,0.9vw,13.5px)] text-white">EFEK SUARA</div>
                  <div className="text-[clamp(6px,0.64vw,9.5px)] text-slate-300 font-semibold">
                    AKTIFKAN ATAU NONAKTIFKAN SUARA PERMAINAN
                  </div>
                </div>
                <PragmaticSwitch
                  checked={sfxEnabled}
                  onClick={onToggleSfx}
                  label="Efek Suara"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/15">
                <div className="leading-tight">
                  <div className="font-black text-[clamp(8px,0.9vw,13.5px)] text-white">PROMOSI SLOT</div>
                  <div className="text-[clamp(6px,0.64vw,9.5px)] text-slate-300 font-semibold">
                    TAMPILKAN LENCANA PROMO
                  </div>
                </div>
                <PragmaticSwitch
                  checked={showPromo}
                  onClick={onTogglePromo}
                  label="Promosi Slot"
                />
              </div>
            </div>
          </div>

          {/* Environment Theme Toggle Bar */}
          <div className="border-t border-white/15 pt-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="leading-tight shrink-0">
              <div className="font-black text-[clamp(8px,0.9vw,13.5px)] text-white uppercase">
                THEME TOGGLE
              </div>
              <div className="text-[clamp(6px,0.64vw,9.5px)] text-slate-300 font-semibold uppercase">
                PILIH SUASANA LATAR SANCTUARY
              </div>
            </div>

            <div
              role="radiogroup"
              aria-label="Theme Toggle"
              className="grid grid-cols-3 gap-1.5 flex-1 sm:max-w-[66%]"
            >
              {ENVIRONMENT_THEMES.map((theme) => {
                const isSelected = environmentTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onMouseEnter={() => soundEngine.playHoverClick()}
                    onClick={() => {
                      soundEngine.playButtonClick();
                      onChangeTheme(theme.id);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-[4px] border px-2 py-1.5 text-[clamp(7px,0.76vw,12px)] font-bold transition cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'border-[#eab308] bg-[#eab308]/20 text-[#ffe869] shadow-[0_0_10px_rgba(234,179,8,0.28)]'
                        : 'border-white/20 bg-white/5 text-slate-300 hover:border-white/45 hover:text-white'
                    }`}
                  >
                    <span
                      className={`w-[clamp(8px,0.75vw,11px)] h-[clamp(8px,0.75vw,11px)] rounded-full bg-gradient-to-br ${theme.swatchClass} border border-white/50 shrink-0`}
                    />
                    <span className="truncate">{theme.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-center space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center tabular-nums">
            <div className="rounded-lg border border-white/15 bg-white/5 p-2.5">
              <div className="text-[clamp(7px,0.72vw,11px)] text-slate-400">Total Putaran</div>
              <div className="mt-1 font-extrabold text-[clamp(11px,1.2vw,18px)] text-white">{stats.totalSpins}</div>
            </div>
            <div className="rounded-lg border border-white/15 bg-white/5 p-2.5">
              <div className="text-[clamp(7px,0.72vw,11px)] text-slate-400">Total Taruhan</div>
              <div className="mt-1 font-extrabold text-[clamp(10px,1.05vw,16px)] text-white">
                {formatIDR(stats.totalWagered, false)}
              </div>
            </div>
            <div className="rounded-lg border border-white/15 bg-white/5 p-2.5">
              <div className="text-[clamp(7px,0.72vw,11px)] text-slate-400">Total Menang</div>
              <div className="mt-1 font-extrabold text-[clamp(10px,1.05vw,16px)] text-emerald-400">
                {formatIDR(stats.totalWon, false)}
              </div>
            </div>
            <div className="rounded-lg border border-white/15 bg-white/5 p-2.5">
              <div className="text-[clamp(7px,0.72vw,11px)] text-slate-400">Menang Terbesar</div>
              <div className="mt-1 font-extrabold text-[clamp(10px,1.05vw,16px)] text-[#ffe869]">
                {formatIDR(stats.biggestWin, false)}
              </div>
            </div>
          </div>

          <div className="text-center">
            <div className="text-[clamp(8px,0.85vw,12px)] font-bold uppercase tracking-wider text-amber-300 mb-2">
              Isi Ulang Saldo Demo Virtual
            </div>
            <div className="flex items-center justify-center gap-2.5">
              {[100000, 1000000, 10000000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onMouseEnter={() => soundEngine.playHoverClick()}
                  onClick={() => {
                    soundEngine.playButtonClick();
                    onResetCredit(amt);
                    onClose();
                  }}
                  className="rounded-md border border-emerald-400/60 bg-emerald-950/70 px-3 py-1.5 text-[clamp(8px,0.85vw,13px)] font-bold text-emerald-300 hover:bg-emerald-600 hover:text-white transition tabular-nums cursor-pointer"
                >
                  {formatIDR(amt, false)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onMouseEnter={() => soundEngine.playHoverClick()}
              onClick={() => {
                soundEngine.playButtonClick();
                setShowHistorySub(false);
              }}
              className="rounded-md border border-white/40 bg-white/10 px-4 py-1 text-[clamp(8px,0.85vw,12px)] font-bold hover:bg-white/20 transition cursor-pointer"
            >
              KEMBALI KE PENGATURAN
            </button>
          </div>
        </div>
      )}

      <div className="text-center text-[clamp(7px,0.7vw,10px)] text-slate-400">
        Simulasi Virtual Gates of Gatot Kaca 1000 · Tidak Terhubung Uang Asli
      </div>
    </div>
  );
};

/* ============================================================================
   4. AUTOPLAY MODAL (Main Otomatis Menu matching Halaman 7/7)
   ============================================================================ */
interface AutoplayModalProps {
  isOpen: boolean;
  isTurbo: boolean;
  onToggleTurbo: () => void;
  onStart: (count: number) => void;
  onClose: () => void;
}

export const AutoplayModal: React.FC<AutoplayModalProps> = ({
  isOpen,
  isTurbo,
  onToggleTurbo,
  onStart,
  onClose,
}) => {
  const [selectedCount, setSelectedCount] = useState<number>(25);

  if (!isOpen) return null;

  return (
    <div className="absolute left-[22.4%] top-[7.8%] w-[55.2%] h-[78.2%] z-30 flex flex-col justify-between bg-black/88 text-white rounded-lg px-[5%] py-[3.5%] overflow-hidden">
      <div className="relative flex items-center justify-center">
        <h2 className="font-bold text-[clamp(11px,1.25vw,19px)] tracking-wide text-[#eab308] uppercase">
          PENGATURAN MAIN OTOMATIS
        </h2>
        <button
          type="button"
          onMouseEnter={() => soundEngine.playHoverClick()}
          onClick={() => {
            soundEngine.playButtonClick();
            onClose();
          }}
          aria-label="Tutup main otomatis"
          className="absolute right-[-3%] top-[-20%] p-1 text-white/85 hover:text-[#ffe869] transition cursor-pointer"
        >
          <X className="w-[clamp(18px,2vw,28px)] h-[clamp(18px,2vw,28px)] stroke-[1.75]" />
        </button>
      </div>

      <div className="flex-1 flex flex-col justify-center items-center space-y-[4%]">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onMouseEnter={() => soundEngine.playHoverClick()}
            onClick={onToggleTurbo}
            className={`px-4 py-1.5 rounded-md border text-[clamp(8px,0.85vw,13px)] font-bold flex items-center gap-2 transition cursor-pointer ${
              isTurbo
                ? 'border-amber-300 bg-amber-500/25 text-[#ffe869]'
                : 'border-white/30 bg-white/5 text-slate-300 hover:border-white/60'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>SPIN TURBO: {isTurbo ? 'AKTIF' : 'NONAKTIF'}</span>
          </button>
        </div>

        <div className="w-full max-w-[85%] text-center">
          <div className="text-[clamp(8px,0.88vw,13px)] font-bold text-slate-200 mb-2">
            JUMLAH SPIN OTOMATIS
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[10, 25, 50, 100].map((cnt) => (
              <button
                key={cnt}
                type="button"
                onMouseEnter={() => soundEngine.playHoverClick()}
                onClick={() => {
                  soundEngine.playButtonClick();
                  setSelectedCount(cnt);
                }}
                className={`py-2 rounded-md border font-extrabold text-[clamp(10px,1.05vw,16px)] tabular-nums transition cursor-pointer ${
                  selectedCount === cnt
                    ? 'border-[#fde047] bg-[#00a651] text-white shadow-[0_0_12px_rgba(0,166,81,0.5)]'
                    : 'border-white/30 bg-[#1e1e1e] text-slate-200 hover:border-[#ffe869]'
                }`}
              >
                {cnt}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onMouseEnter={() => soundEngine.playHoverClick()}
          onClick={() => {
            soundEngine.playButtonClick();
            onStart(selectedCount);
            onClose();
          }}
          className="px-7 py-2 rounded-full border-2 border-[#b5ff9e] bg-gradient-to-b from-[#16db57] to-[#088530] font-display font-black text-[clamp(10px,1.05vw,16px)] text-white shadow-lg hover:brightness-110 active:scale-95 transition cursor-pointer"
        >
          MULAI MAIN OTOMATIS ({selectedCount})
        </button>
      </div>

      <div className="text-center text-[clamp(7px,0.7vw,10px)] text-slate-400">
        Anda dapat menghentikan putaran otomatis kapan saja dari bilah kontrol bawah
      </div>
    </div>
  );
};

/* ============================================================================
   COIN FALL PARTICLE SHOWER (coinFall)
   ============================================================================ */
interface CoinRainParticlesProps {
  coinCount: number;
  sparkCount: number;
}

const CoinRainParticles: React.FC<CoinRainParticlesProps> = ({ coinCount, sparkCount }) => {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ perspective: '800px' }}>
      {/* Soft golden celebration radial glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(255,215,0,0.22)_0%,rgba(245,158,11,0.08)_45%,transparent_75%)]" />

      {/* Golden sparkle embers */}
      {Array.from({ length: sparkCount }).map((_, i) => {
        const leftPct = (i * 17.3 + 4) % 98;
        const sizePx = 4 + (i % 4) * 2;
        const dur = (1.6 + (i % 5) * 0.35).toFixed(2);
        const delay = ((i % 8) * 0.14).toFixed(2);
        return (
          <span
            key={`spark-${i}`}
            className="absolute rounded-full bg-[#fff5a8] shadow-[0_0_10px_rgba(255,220,80,0.95)]"
            style={{
              left: `${leftPct}%`,
              top: '-6%',
              width: `${sizePx}px`,
              height: `${sizePx}px`,
              animation: `coinSparkFall ${dur}s linear ${delay}s infinite`,
            }}
          />
        );
      })}

      {/* Multi-depth 3D spinning gold coins (8-frame sprite strip + coinFall) */}
      {Array.from({ length: coinCount }).map((_, i) => {
        const isForeground = i % 3 === 0;
        const isBackground = i % 3 === 2;
        const sizePx = isForeground ? 44 + (i % 3) * 6 : isBackground ? 24 + (i % 3) * 4 : 34 + (i % 3) * 5;
        const leftPct = ((i * 7.9 + (i % 4) * 3.1) % 96).toFixed(1);
        const dur = isForeground
          ? (1.35 + (i % 4) * 0.2).toFixed(2)
          : isBackground
            ? (2.15 + (i % 4) * 0.28).toFixed(2)
            : (1.7 + (i % 4) * 0.24).toFixed(2);
        // Immediate wave + staggered follow-up waves
        const delay = (i < 12 ? (i % 6) * 0.05 : ((i - 12) % 9) * 0.16).toFixed(2);
        const animName = i % 2 === 0 ? 'coinFall' : 'coinFallAlt';
        const spinDelay = ((i % 7) * 0.08).toFixed(2);

        return (
          <div
            key={`coin-${i}`}
            className="absolute"
            style={{
              left: `${leftPct}%`,
              top: '-14%',
              width: `${sizePx}px`,
              height: `${sizePx}px`,
              zIndex: isForeground ? 2 : 0,
              filter: isBackground
                ? 'brightness(0.85) drop-shadow(0 2px 4px rgba(0,0,0,0.6))'
                : 'brightness(1.08) drop-shadow(0 4px 10px rgba(255,200,0,0.55))',
              animation: `${animName} ${dur}s linear ${delay}s infinite`,
            }}
          >
            <div
              className="w-full h-full animate-coin-spin-sprite"
              style={{
                backgroundImage: `url(${ASSETS.coinSpinStrip})`,
                animationDelay: `${spinDelay}s`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
};

/* ============================================================================
   5. FREE SPIN INTRO / SUMMARY MODAL
   ============================================================================ */
interface FreeSpinOverlayModalProps {
  mode: 'INTRO' | 'SUMMARY';
  spinsCount: number;
  totalWon: number;
  onAction: () => void;
}

export const FreeSpinOverlayModal: React.FC<FreeSpinOverlayModalProps> = ({
  mode,
  spinsCount,
  totalWon,
  onAction,
}) => {
  return (
    <div
      onClick={onAction}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 cursor-pointer overflow-hidden"
    >
      {/* Golden Radial Starburst behind Parchment */}
      <img
        src={ASSETS.winStarburst}
        alt=""
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute w-[min(92vw,680px)] h-auto opacity-75 mix-blend-screen animate-spin-slow"
        style={{ animationDuration: '16s' }}
      />

      {mode === 'SUMMARY' && totalWon > 0 && (
        <CoinRainParticles coinCount={34} sparkCount={18} />
      )}

      <div
        className="relative z-10 w-full max-w-[430px] aspect-[275/320] flex flex-col items-center justify-center px-10 py-12 text-center"
        style={{ animation: 'winBannerPop 0.35s cubic-bezier(0.16, 1, 0.3, 1) both' }}
      >
        <img
          src={ASSETS.parchmentScroll}
          alt=""
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 w-full h-full object-fill drop-shadow-[0_12px_36px_rgba(0,0,0,0.92)]"
        />

        {mode === 'SUMMARY' && (
          <div
            className="pointer-events-none absolute -bottom-[8%] inset-x-[-14%] h-[42%] z-20 animate-win-fire-sprite mix-blend-screen"
            style={{ backgroundImage: `url(${ASSETS.winFireStrip})` }}
          />
        )}

        <div className="relative z-10 flex flex-col items-center">
          <img
            src={ASSETS.logo}
            alt="Gates of Gatot Kaca 1000"
            referrerPolicy="no-referrer"
            className="mx-auto w-32 h-auto mb-1.5 drop-shadow-[0_4px_8px_rgba(0,0,0,0.7)]"
          />
          {mode === 'INTRO' ? (
            <>
              <div className="font-display text-2xl sm:text-3xl font-black text-[#ffe869] text-stroke-gold">
                SELAMAT!
              </div>
              <div className="mt-1.5 text-sm sm:text-base font-extrabold text-[#3f1300]">ANDA MEMENANGKAN</div>
              <div className="my-1 font-display text-5xl sm:text-6xl font-black text-[#0ea5e9] text-stroke-dark tabular-nums">
                {spinsCount}
              </div>
              <div className="font-display text-xl sm:text-2xl font-black text-[#ffe869] text-stroke-gold">
                SPIN GRATIS
              </div>
              <p className="mt-2 text-[11px] sm:text-xs font-bold text-[#4a1d06] leading-snug max-w-[260px]">
                Semua Orb Pengali yang mendarat pada putaran menang akan ditambahkan ke Pengali Total!
              </p>
            </>
          ) : (
            <>
              <div className="font-display text-xl sm:text-2xl font-black text-[#ffe869] text-stroke-gold">
                SPIN GRATIS SELESAI
              </div>
              <div className="mt-1.5 text-xs sm:text-sm font-extrabold text-[#4a1d06]">
                TOTAL KEMENANGAN DALAM {spinsCount} PUTARAN
              </div>
              <div className="my-3 font-display text-2xl sm:text-4xl font-black text-[#ffe869] text-stroke-gold tabular-nums">
                {formatIDR(totalWon, true)}
              </div>
            </>
          )}

          <button
            type="button"
            onMouseEnter={() => soundEngine.playHoverClick()}
            onClick={onAction}
            className="mt-3 inline-flex items-center justify-center rounded-xl border-2 border-[#fff3a8] bg-gradient-to-b from-amber-400 to-amber-600 px-7 py-2 font-display text-xs sm:text-sm font-black text-black shadow-lg hover:brightness-110 active:scale-95 transition cursor-pointer"
          >
            {mode === 'INTRO' ? 'MULAI SPIN GRATIS' : 'LANJUTKAN BERMAIN'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   6. WIN CELEBRATION OVERLAY
   ============================================================================ */
interface WinCelebrationOverlayProps {
  tier: WinTier;
  amount: number;
  onDismiss: () => void;
}

export const WinCelebrationOverlay: React.FC<WinCelebrationOverlayProps> = ({
  tier,
  amount,
  onDismiss,
}) => {
  const [displayAmount, setDisplayAmount] = useState(0);

  useEffect(() => {
    if (tier === 'NONE') return;
    let rafId = 0;
    const duration = 1200;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayAmount(amount * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [amount, tier]);

  if (tier === 'NONE') return null;

  const titleImageMap: Record<Exclude<WinTier, 'NONE'>, { src: string; alt: string }> = {
    NICE: { src: ASSETS.winTitleNice, alt: 'NICE!' },
    MEGA: { src: ASSETS.winTitleMega, alt: 'MEGA!' },
    SUPERB: { src: ASSETS.winTitleSuperb, alt: 'SUPERB!' },
    SENSATIONAL: { src: ASSETS.winTitleSensational, alt: 'SENSATIONAL!' },
  };

  const particleBudget: Record<Exclude<WinTier, 'NONE'>, { coins: number; sparks: number }> = {
    NICE: { coins: 28, sparks: 14 },
    MEGA: { coins: 38, sparks: 20 },
    SUPERB: { coins: 48, sparks: 26 },
    SENSATIONAL: { coins: 60, sparks: 32 },
  };

  const { coins, sparks } = particleBudget[tier];
  const titleAsset = titleImageMap[tier];

  return (
    <div
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-[2px] cursor-pointer overflow-hidden"
    >
      {/* Golden Sunburst Rotating Glow */}
      <img
        src={ASSETS.winStarburst}
        alt=""
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute w-[min(95vw,760px)] h-auto opacity-85 mix-blend-screen animate-spin-slow"
        style={{ animationDuration: '12s' }}
      />

      <CoinRainParticles coinCount={coins} sparkCount={sparks} />

      <div
        className="relative z-10 flex flex-col items-center text-center px-6 py-6 max-w-[92vw]"
        style={{ animation: 'winBannerPop 0.35s cubic-bezier(0.16, 1, 0.3, 1) both' }}
      >
        <img
          src={titleAsset.src}
          alt={titleAsset.alt}
          referrerPolicy="no-referrer"
          className="w-[min(86vw,540px)] h-auto object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.95)]"
        />

        <div className="relative mt-2 px-8 py-3">
          {/* Real-time 4-frame blazing fire along bottom of payout banner */}
          <div
            className="pointer-events-none absolute -bottom-[38%] inset-x-[-18%] h-[115%] animate-win-fire-sprite mix-blend-screen"
            style={{ backgroundImage: `url(${ASSETS.winFireStrip})` }}
          />
          <div className="relative z-10 font-display text-3xl sm:text-5xl font-black text-[#ffe869] text-stroke-gold tabular-nums drop-shadow-[0_4px_12px_rgba(0,0,0,0.95)]">
            {formatIDR(displayAmount, true)}
          </div>
        </div>

        <div className="relative z-10 mt-5 text-xs font-bold tracking-wider text-amber-200/90 text-stroke-dark uppercase">
          Ketuk di mana saja untuk melanjutkan
        </div>
      </div>
    </div>
  );
};
