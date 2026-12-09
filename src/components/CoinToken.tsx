import React from 'react';

interface CoinStyle {
  outer: string;
  inner: string;
  text: string;
  label: string;
}

function getCoinVisual(value: number): CoinStyle {
  if (value >= 100) {
    return {
      outer: 'from-slate-100 via-amber-200 to-slate-400 border-amber-200/80 shadow-amber-400/25',
      inner: 'from-slate-800 via-slate-900 to-slate-950 border-amber-300/60',
      text: 'text-amber-200',
      label: 'Platinum',
    };
  }
  if (value >= 50) {
    return {
      outer: 'from-emerald-300 via-amber-300 to-emerald-600 border-emerald-200/70 shadow-emerald-500/20',
      inner: 'from-emerald-900 via-emerald-950 to-slate-950 border-amber-300/50',
      text: 'text-amber-200',
      label: 'Royal',
    };
  }
  if (value >= 20) {
    return {
      outer: 'from-amber-200 via-amber-400 to-amber-700 border-amber-100/70 shadow-amber-500/25',
      inner: 'from-amber-700 via-amber-800 to-amber-950 border-amber-200/50',
      text: 'text-amber-50',
      label: 'Gold',
    };
  }
  if (value >= 10) {
    return {
      outer: 'from-slate-100 via-slate-300 to-slate-500 border-white/60 shadow-slate-400/20',
      inner: 'from-slate-600 via-slate-700 to-slate-800 border-slate-200/50',
      text: 'text-white',
      label: 'Silver',
    };
  }
  if (value >= 3) {
    return {
      outer: 'from-orange-200 via-amber-600 to-amber-900 border-orange-200/50 shadow-orange-700/20',
      inner: 'from-amber-800 via-orange-900 to-stone-950 border-amber-300/40',
      text: 'text-amber-100',
      label: 'Bronze',
    };
  }
  return {
    outer: 'from-amber-300 via-orange-700 to-stone-800 border-orange-300/40 shadow-orange-900/20',
    inner: 'from-stone-800 via-orange-950 to-stone-950 border-orange-400/35',
    text: 'text-orange-100',
    label: 'Copper',
  };
}

interface CoinButtonProps {
  value: number;
  hotkey: number;
  remainingStock?: number;
  disabled: boolean;
  tooLarge: boolean;
  onSelect: (value: number) => void;
}

export const CoinMintButton: React.FC<CoinButtonProps> = ({
  value,
  hotkey,
  remainingStock,
  disabled,
  tooLarge,
  onSelect,
}) => {
  const style = getCoinVisual(value);
  const outOfStock = remainingStock !== undefined && remainingStock <= 0;

  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      disabled={disabled}
      aria-label={`Collect ${value} coin${remainingStock !== undefined ? `, ${remainingStock} remaining` : ''}`}
      className={`group relative flex flex-col items-center justify-center gap-2 rounded-xl border p-3.5 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
        disabled
          ? 'cursor-not-allowed border-emerald-800/40 bg-[#0d1f19]/60 opacity-45'
          : 'cursor-pointer border-emerald-700/60 bg-[#122820] hover:-translate-y-1 hover:border-amber-400/70 hover:bg-[#163127] active:translate-y-0 active:scale-95'
      }`}
    >
      <div className="flex w-full items-center justify-between text-[11px] font-medium text-slate-400">
        <span className="font-mono text-slate-400">[{hotkey}]</span>
        <span className="font-mono tabular-nums text-amber-300/90">
          {remainingStock === undefined ? '∞' : `${remainingStock} left`}
        </span>
      </div>

      <div
        className={`relative flex h-16 w-16 items-center justify-center rounded-full border-2 bg-gradient-to-br p-1.5 shadow-lg transition-transform duration-150 ${
          style.outer
        } ${!disabled ? 'group-hover:scale-105' : ''}`}
      >
        <div
          className={`flex h-full w-full items-center justify-center rounded-full border bg-gradient-to-b ${style.inner}`}
        >
          <span className={`font-mono text-lg font-bold tabular-nums tracking-tight ${style.text}`}>
            {value}
          </span>
        </div>
      </div>

      <div className="text-xs font-medium text-slate-300">
        {outOfStock ? 'Empty' : tooLarge ? 'Too big' : style.label}
      </div>
    </button>
  );
};

interface CollectedCoinChipProps {
  value: number;
  onRemove: () => void;
}

export const CollectedCoinChip: React.FC<CollectedCoinChipProps> = ({ value, onRemove }) => {
  const style = getCoinVisual(value);
  return (
    <button
      type="button"
      onClick={onRemove}
      title="Click to remove coin"
      aria-label={`Remove ${value} coin from chest`}
      className={`animate-coin-pop group relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 bg-gradient-to-br p-1 shadow-md transition-transform duration-150 hover:-translate-y-0.5 hover:scale-105 focus-visible:outline-2 focus-visible:outline-amber-400 ${style.outer}`}
    >
      <div
        className={`flex h-full w-full items-center justify-center rounded-full border bg-gradient-to-b ${style.inner}`}
      >
        <span className={`font-mono text-xs font-bold tabular-nums ${style.text}`}>{value}</span>
      </div>
    </button>
  );
};
