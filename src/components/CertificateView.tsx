import React, { useState } from 'react';
import { Download, RotateCcw, Award, ArrowLeft } from 'lucide-react';

interface CertificateViewProps {
  playerName: string;
  totalXp: number;
  totalCoinsCollected: number;
  totalStars: number;
  maxStars: number;
  onBackToMap: () => void;
  onResetJourney: () => void;
}

function getRankTitle(stars: number, maxStars: number): string {
  const ratio = maxStars > 0 ? stars / maxStars : 0;
  if (ratio >= 0.9) return 'Grand Master of the Greedy Vault';
  if (ratio >= 0.7) return 'Royal Treasury Strategist';
  return 'Certified Vault Explorer';
}

export const CertificateView: React.FC<CertificateViewProps> = ({
  playerName,
  totalXp,
  totalCoinsCollected,
  totalStars,
  maxStars,
  onBackToMap,
  onResetJourney,
}) => {
  const [downloading, setDownloading] = useState(false);
  const rankTitle = getRankTitle(totalStars, maxStars);
  const dateString = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const width = 1600;
      const height = 1130;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // 1. Deep Royal Emerald Parchment Background
      const bgGrad = ctx.createRadialGradient(width / 2, height / 2, 80, width / 2, height / 2, 920);
      bgGrad.addColorStop(0, '#133127');
      bgGrad.addColorStop(0.65, '#0b1e17');
      bgGrad.addColorStop(1, '#06110d');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle geometric corner accents
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.12)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const inset = 90 + i * 18;
        ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
      }

      // 2. Ornate Gold Double Border
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 6;
      ctx.strokeRect(42, 42, width - 84, height - 84);

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.strokeRect(58, 58, width - 116, height - 116);

      // Corner medallions
      const corners = [
        [68, 68],
        [width - 68, 68],
        [68, height - 68],
        [width - 68, height - 68],
      ];
      corners.forEach(([cx, cy]) => {
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#091511';
        ctx.fill();
      });

      // 3. Top Crest Emblem
      ctx.beginPath();
      ctx.arc(width / 2, 165, 52, 0, Math.PI * 2);
      const sealGrad = ctx.createLinearGradient(width / 2 - 52, 113, width / 2 + 52, 217);
      sealGrad.addColorStop(0, '#fde68a');
      sealGrad.addColorStop(0.5, '#f59e0b');
      sealGrad.addColorStop(1, '#b45309');
      ctx.fillStyle = sealGrad;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(width / 2, 165, 42, 0, Math.PI * 2);
      ctx.fillStyle = '#0c221a';
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 28px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GV', width / 2, 167);

      // 4. Certificate Heading
      ctx.fillStyle = '#fcd34d';
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('GREEDY VAULT  ·  COIN QUEST', width / 2, 255);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 58px "Cinzel", Georgia, serif';
      ctx.fillText('CERTIFICATE OF MASTERY', width / 2, 322);

      // Divider line
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width / 2 - 260, 368);
      ctx.lineTo(width / 2 + 260, 368);
      ctx.stroke();

      // 5. Recipient Subtitle & Name
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('This certifies that', width / 2, 428);

      const displayName = playerName.trim() || 'Vault Challenger';
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 64px "Cinzel", Georgia, serif';
      ctx.fillText(displayName, width / 2, 505, width - 260);

      // Name underline
      const nameWidth = Math.min(820, Math.max(360, ctx.measureText(displayName).width + 80));
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width / 2 - nameWidth / 2, 552);
      ctx.lineTo(width / 2 + nameWidth / 2, 552);
      ctx.stroke();

      // 6. Achievement Copy
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        'successfully conquered Easy, Medium, and Hard coin vaults,',
        width / 2,
        612
      );
      ctx.fillText(
        'mastering greedy coin selection and trap-spotting strategy.',
        width / 2,
        650
      );

      // 7. Stats Box Strip
      const boxY = 710;
      const boxW = 1080;
      const boxH = 128;
      const boxX = (width - boxW) / 2;

      ctx.fillStyle = 'rgba(15, 38, 30, 0.9)';
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(boxX, boxY, boxW, boxH);

      const stats = [
        { label: 'TOTAL XP EARNED', value: `${totalXp.toLocaleString()} XP` },
        { label: 'COINS COLLECTED', value: `${totalCoinsCollected}` },
        { label: 'VAULT STARS', value: `${totalStars} / ${maxStars}` },
        { label: 'HONOR RANK', value: rankTitle.includes('Grand') ? 'Grand Master' : rankTitle.includes('Royal') ? 'Strategist' : 'Explorer' },
      ];

      stats.forEach((item, index) => {
        const colW = boxW / stats.length;
        const cx = boxX + colW * index + colW / 2;
        if (index > 0) {
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.2)';
          ctx.beginPath();
          ctx.moveTo(boxX + colW * index, boxY + 24);
          ctx.lineTo(boxX + colW * index, boxY + boxH - 24);
          ctx.stroke();
        }
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(item.label, cx, boxY + 42);

        ctx.fillStyle = '#fde68a';
        ctx.font = '700 28px "JetBrains Mono", monospace';
        ctx.fillText(item.value, cx, boxY + 84);
      });

      // 8. Footer Signatures & POWERED BY KAPIL Seal
      const footerY = 955;

      // Left: Date
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(dateString, 340, footerY - 14);
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
      ctx.beginPath();
      ctx.moveTo(210, footerY + 12);
      ctx.lineTo(470, footerY + 12);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Date Awarded', 340, footerY + 38);

      // Center: Official Gold Seal
      ctx.beginPath();
      ctx.arc(width / 2, footerY + 4, 58, 0, Math.PI * 2);
      ctx.fillStyle = sealGrad;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(width / 2, footerY + 4, 49, 0, Math.PI * 2);
      ctx.fillStyle = '#091511';
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('VERIFIED', width / 2, footerY - 12);
      ctx.font = '700 18px "Cinzel", Georgia, serif';
      ctx.fillText('KAPIL', width / 2, footerY + 12);
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#fde68a';
      ctx.fillText('SEAL', width / 2, footerY + 32);

      // Right: Powered By Kapil signature
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 28px "Cinzel", Georgia, serif';
      ctx.fillText('POWERED BY KAPIL', width - 340, footerY - 14);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
      ctx.beginPath();
      ctx.moveTo(width - 490, footerY + 12);
      ctx.lineTo(width - 190, footerY + 12);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Creator & Vault Architect', width - 340, footerY + 38);

      // Download PNG
      const safeName = (playerName.trim() || 'challenger').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `greedy-vault-certificate-${safeName}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }, 'image/png');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToMap}
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-700/60 bg-[#11261e] px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Levels
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onResetJourney}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-800/70 bg-[#0d1e18] px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Profile
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={downloading}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition-all hover:bg-amber-400 active:scale-95 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {downloading ? 'Preparing PNG...' : 'Download PNG'}
          </button>
        </div>
      </div>

      {/* Interactive Certificate Preview */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-amber-500/70 bg-gradient-to-br from-[#133127] via-[#0b1e17] to-[#06110d] p-4 shadow-2xl sm:p-8">
        <div className="relative rounded-xl border border-amber-400/40 px-6 py-10 text-center sm:px-12 sm:py-12">
          {/* Crest */}
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-400 bg-[#0b1f18] shadow-inner">
            <Award className="h-8 w-8 text-amber-400" />
          </div>

          <p className="text-xs font-semibold tracking-widest text-amber-300/90 uppercase">
            Greedy Vault · Coin Quest
          </p>

          <h1
            className="mt-2 text-2xl font-bold tracking-wide text-slate-50 sm:text-4xl"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            CERTIFICATE OF MASTERY
          </h1>

          <div className="mx-auto my-5 h-px w-48 bg-amber-400/40" />

          <p className="text-sm text-slate-300 sm:text-base">This certifies that</p>

          <p
            className="mt-2 text-3xl font-bold text-amber-400 sm:text-5xl"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {playerName}
          </p>

          <div className="mx-auto mt-3 h-px w-72 max-w-full bg-amber-400/40" />

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
            successfully conquered Easy, Medium, and Hard coin vaults, mastering greedy coin
            selection and trap-spotting strategy.
          </p>

          {/* Stats Strip */}
          <div className="mx-auto mt-8 grid max-w-3xl grid-cols-2 divide-y divide-amber-400/20 rounded-xl border border-amber-400/30 bg-[#0a1a14]/90 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <div className="text-xs font-medium text-slate-400">Total XP</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-300">
                {totalXp.toLocaleString()}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs font-medium text-slate-400">Coins Collected</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-300">
                {totalCoinsCollected}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs font-medium text-slate-400">Vault Stars</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-300">
                {totalStars} / {maxStars}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs font-medium text-slate-400">Honor Rank</div>
              <div className="mt-1 text-sm font-semibold text-amber-200">{rankTitle}</div>
            </div>
          </div>

          {/* Footer Attribution */}
          <div className="mt-10 flex flex-col items-center justify-between gap-6 border-t border-amber-400/20 pt-8 sm:flex-row">
            <div className="text-center sm:text-left">
              <div className="text-sm font-semibold text-slate-100">{dateString}</div>
              <div className="mt-1 text-xs text-slate-400">Date Awarded</div>
            </div>

            <div className="flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-amber-400 bg-[#091511] shadow-lg">
              <span className="text-[10px] font-bold tracking-wider text-amber-300">VERIFIED</span>
              <span
                className="text-sm font-bold text-amber-400"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                KAPIL
              </span>
            </div>

            <div className="text-center sm:text-right">
              <div
                className="text-lg font-bold tracking-wide text-amber-400"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                POWERED BY KAPIL
              </div>
              <div className="mt-1 text-xs text-slate-400">Creator & Vault Architect</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
