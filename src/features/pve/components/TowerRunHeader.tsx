import React from 'react';
import { Bookmark, Trash2 } from 'lucide-react';

interface TowerRunHeaderProps {
  accentStyle?: 'rainbow' | 'danger' | 'emerald' | 'cyan';
  eyebrow: React.ReactNode;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  progressPercent?: number;
  savesCount?: number;
  maxSaves?: number;
  mutatingRun?: boolean;
  starting?: boolean;
  confirmReset?: boolean;
  onSetConfirmReset?: (next: boolean) => void;
  onPauseRun?: () => void;
  onAbandonRun?: () => void;
  rightSlot?: React.ReactNode;
  topRightSlot?: React.ReactNode;
  alertSlot?: React.ReactNode;
  footer?: React.ReactNode;
  attachedBottom?: boolean;
}

export const TowerRunHeader: React.FC<TowerRunHeaderProps> = ({
  accentStyle = 'rainbow',
  eyebrow,
  title,
  subtitle,
  progressPercent,
  savesCount,
  maxSaves,
  mutatingRun = false,
  starting = false,
  confirmReset = false,
  onSetConfirmReset,
  onPauseRun,
  onAbandonRun,
  rightSlot,
  topRightSlot,
  alertSlot,
  footer,
  attachedBottom = false,
}) => {
  const barStyle =
    accentStyle === 'danger'
      ? { background: '#EF4444' }
      : accentStyle === 'emerald'
        ? { background: '#10B981' }
        : accentStyle === 'cyan'
          ? { background: '#38C8E8' }
          : { background: 'var(--gls-rainbow)' };

  const showSaveButtons =
    typeof savesCount === 'number' && typeof maxSaves === 'number' && Boolean(onPauseRun);
  const hasRunActions = Boolean(rightSlot || showSaveButtons || onAbandonRun);
  const hasProgress = typeof progressPercent === 'number';

  const runActionsNode = hasRunActions ? (
    <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
      {rightSlot}
      {showSaveButtons && onPauseRun && (
        <button
          type="button"
          disabled={mutatingRun || starting}
          onClick={onPauseRun}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-[#C3CCD6] bg-[#0B0E14] border border-[#28313C] hover:text-[#F0F2F5] hover:border-[#38C8E8]/60 cursor-pointer disabled:opacity-50"
        >
          <Bookmark className="w-3.5 h-3.5 text-[#38C8E8]" />
          <span>
            Saves ({savesCount}/{maxSaves})
          </span>
        </button>
      )}

      {onAbandonRun &&
        (onSetConfirmReset ? (
          confirmReset ? (
            <>
              <button
                type="button"
                onClick={() => onSetConfirmReset(false)}
                className="px-2.5 py-1.5 rounded text-xs font-medium text-[#C3CCD6] bg-[#1A2029] border border-[#28313C] cursor-pointer"
              >
                Manter Save
              </button>
              <button
                type="button"
                disabled={mutatingRun}
                onClick={() => {
                  onSetConfirmReset(false);
                  onAbandonRun();
                }}
                className="px-2.5 py-1.5 rounded text-xs font-semibold text-white bg-red-600 hover:bg-red-500 cursor-pointer disabled:opacity-50"
              >
                Confirmar Exclusão
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={mutatingRun || starting}
              onClick={() => onSetConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-[#8793A1] bg-[#0B0E14] border border-[#28313C] hover:text-red-300 hover:border-red-500/45 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Apagar Save</span>
            </button>
          )
        ) : (
          <button
            type="button"
            disabled={mutatingRun || starting}
            onClick={onAbandonRun}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-[#8793A1] bg-[#0B0E14] border border-[#28313C] hover:text-red-300 hover:border-red-500/45 cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Apagar Save</span>
          </button>
        ))}
    </div>
  ) : null;

  return (
    <>
      <header
        className={`gls-panel overflow-hidden ${
          attachedBottom ? 'rounded-b-none border-b-0' : ''
        }`}
      >
        <div className="h-[2px] w-full" style={barStyle} />
        <div className="px-4 py-3 sm:px-5 sm:py-3 space-y-2.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                {eyebrow}
              </div>
              {title && (
                <h1 className="font-display text-lg sm:text-xl font-bold text-[#F0F2F5] tracking-tight leading-snug">
                  {title}
                </h1>
              )}
              {subtitle && (
                <div className="text-xs text-[#8793A1] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  {subtitle}
                </div>
              )}
            </div>

            {topRightSlot ? topRightSlot : runActionsNode}
          </div>

          {topRightSlot && (hasProgress || footer || hasRunActions) ? (
            <div className="pt-2 border-t border-[#1D2430] flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="flex-1 min-w-0 space-y-1.5">
                {hasProgress && (
                  <div className="w-full h-1.5 bg-[#0B0E14] border border-[#222B36] rounded overflow-hidden">
                    <div
                      className="h-full bg-[#38C8E8] transition-all"
                      style={{ width: `${Math.max(4, Math.min(100, progressPercent))}%` }}
                    />
                  </div>
                )}
                {footer}
              </div>
              {runActionsNode}
            </div>
          ) : (
            <>
              {hasProgress && (
                <div className="w-full h-1.5 bg-[#0B0E14] border border-[#222B36] rounded overflow-hidden">
                  <div
                    className="h-full bg-[#38C8E8] transition-all"
                    style={{ width: `${Math.max(4, Math.min(100, progressPercent))}%` }}
                  />
                </div>
              )}
              {footer && <div className="pt-2 border-t border-[#1D2430]">{footer}</div>}
            </>
          )}
        </div>
      </header>
      {alertSlot}
    </>
  );
};
