import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';
import {
  PvEFormat,
  PvEMoveMeta,
  PvERoguelikeMemberPreview,
  PvERoguelikeRole,
  PvEStatKey,
  PvEStatMap,
} from '../../../domain/models/pve';
import { getPvESpriteCandidates } from '../../../domain/pveRules';
import { TYPE_COLORS } from '../../../domain/constants/types';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';
import { TypeBadge } from '../../../components/pokemon/TypeBadge';

const ROLE_LABELS: Record<PvERoguelikeRole, string> = {
  physical: 'Atacante Físico',
  special: 'Atacante Especial',
  bulky: 'Defensivo',
  support: 'Suporte',
};

const ROLE_COLORS: Record<PvERoguelikeRole, string> = {
  physical: 'text-orange-300 border-orange-500/35 bg-orange-500/10',
  special: 'text-sky-300 border-sky-500/35 bg-sky-500/10',
  bulky: 'text-emerald-300 border-emerald-500/35 bg-emerald-500/10',
  support: 'text-violet-300 border-violet-500/35 bg-violet-500/10',
};

const STAT_COLUMNS: Array<{ key: PvEStatKey; label: string }> = [
  { key: 'hp', label: 'HP' },
  { key: 'atk', label: 'Atk' },
  { key: 'def', label: 'Def' },
  { key: 'spa', label: 'SpA' },
  { key: 'spd', label: 'SpD' },
  { key: 'spe', label: 'Spe' },
];

const STAT_NAME_SHORT: Record<PvEStatKey, string> = {
  hp: 'HP',
  atk: 'Atk',
  def: 'Def',
  spa: 'SpA',
  spd: 'SpD',
  spe: 'Spe',
};

function getStageLabel(member: PvERoguelikeMemberPreview): string {
  if (member.isFinalStage) return 'Final';
  if (member.stageIndex === 0) return 'Base';
  return 'Intermediário';
}

function formatIvSummary(ivsMap?: PvEStatMap): string {
  if (!ivsMap) return '31 em tudo';
  const non31 = STAT_COLUMNS.filter(({ key }) => Number(ivsMap[key]) !== 31).map(
    ({ key, label }) => `${ivsMap[key]} ${label}`
  );
  return non31.length > 0 ? non31.join(' / ') : '31 em tudo';
}

function formatNatureSummary(mon: PvERoguelikeMemberPreview): string {
  if (!mon.nature) return '—';
  if (mon.naturePlus && mon.natureMinus) {
    return `${mon.nature} (+${STAT_NAME_SHORT[mon.naturePlus]}, -${STAT_NAME_SHORT[mon.natureMinus]})`;
  }
  return `${mon.nature} (Neutra)`;
}

function buildPartyPokePaste(party: PvERoguelikeMemberPreview[], format: PvEFormat): string {
  return party
    .map((mon) => {
      const itemPart = mon.item ? ` @ ${mon.item}` : '';
      const lines: string[] = [`${mon.species}${itemPart}`];
      if (mon.ability) lines.push(`Ability: ${mon.ability}`);
      const level = mon.statsLevel ?? mon.level ?? (format === 'doubles' ? 50 : 100);
      if (level !== 100 || format === 'doubles') {
        lines.push(`Level: ${level}`);
      }
      if (mon.evs) lines.push(`EVs: ${mon.evs}`);
      if (mon.ivsMap) {
        const non31 = STAT_COLUMNS.filter(({ key }) => Number(mon.ivsMap![key]) !== 31).map(
          ({ key, label }) => `${mon.ivsMap![key]} ${label}`
        );
        if (non31.length > 0) lines.push(`IVs: ${non31.join(' / ')}`);
      }
      if (mon.nature) lines.push(`${mon.nature} Nature`);
      for (const mv of mon.moves) {
        lines.push(`- ${mv}`);
      }
      return lines.join('\n');
    })
    .join('\n\n');
}

function getCategoryShort(category: string): { label: string; className: string } {
  if (category === 'Physical') return { label: 'Fís', className: 'text-orange-300' };
  if (category === 'Special') return { label: 'Esp', className: 'text-sky-300' };
  return { label: 'St', className: 'text-[#8793A1]' };
}

const PartySprite: React.FC<{
  dexNum: number;
  species: string;
  spriteId?: string;
}> = ({ dexNum, species, spriteId }) => {
  const candidates = useMemo(
    () => getPvESpriteCandidates(dexNum, spriteId, species),
    [dexNum, spriteId, species]
  );
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
  }, [dexNum, spriteId, species]);

  const url = candidates[step] ?? null;
  const isPixelSprite = Boolean(url && !url.includes('/sprites/dex/'));

  return (
    <div className="w-12 h-12 shrink-0 rounded bg-[#141A24] border border-[#222B36] flex items-center justify-center overflow-hidden">
      {url ? (
        <img
          src={url}
          alt={species}
          loading="lazy"
          className="w-12 h-12 object-contain"
          style={isPixelSprite ? { imageRendering: 'pixelated' } : undefined}
          onError={() => setStep((prev) => prev + 1)}
        />
      ) : (
        <span className="font-mono text-xs font-semibold text-[#8793A1]">
          {species.slice(0, 3).toUpperCase()}
        </span>
      )}
    </div>
  );
};

interface TowerPartySummaryGridProps {
  party: PvERoguelikeMemberPreview[];
  format: PvEFormat;
  columns?: 2 | 3;
  showCopyPaste?: boolean;
  headerTitle?: string;
  headerSubtitle?: string;
}

export const TowerPartySummaryGrid: React.FC<TowerPartySummaryGridProps> = ({
  party,
  format,
  columns = 2,
  showCopyPaste = true,
  headerTitle,
  headerSubtitle,
}) => {
  const [copied, setCopied] = useState(false);

  if (!party || party.length === 0) {
    return <p className="text-xs text-[#8793A1]">Sem Pokémon na equipe.</p>;
  }

  const handleCopyPaste = async () => {
    const paste = buildPartyPokePaste(party, format);
    try {
      await navigator.clipboard.writeText(paste);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Silencioso caso clipboard não esteja disponível no iframe
    }
  };

  const gridClass =
    columns === 3
      ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3'
      : 'grid grid-cols-1 md:grid-cols-2 gap-3';

  return (
    <div className="space-y-3">
      {(headerTitle || headerSubtitle || showCopyPaste) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            {headerTitle && (
              <h2
                className="text-sm sm:text-base font-bold text-[#F0F2F5]"
                style={{ fontFamily: 'Space Grotesk, sans-serif' }}
              >
                {headerTitle}
              </h2>
            )}
            {headerSubtitle && (
              <p className="text-xs text-[#8793A1]">{headerSubtitle}</p>
            )}
          </div>
          {showCopyPaste && (
            <button
              type="button"
              onClick={handleCopyPaste}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-[11px] font-medium bg-[#0B0E14] border border-[#28313C] text-[#C8D2DE] hover:border-[#38C8E8]/60 hover:text-[#38C8E8] transition-colors cursor-pointer shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                  <span className="text-emerald-300">PokéPaste copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar PokéPaste</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      <div className={gridClass} data-testid="tower-party-summary-grid">
        {party.map((mon, idx) => {
          const level = mon.statsLevel ?? mon.level ?? (format === 'doubles' ? 50 : 100);
          const ivSummary = formatIvSummary(mon.ivsMap);
          const movesList: PvEMoveMeta[] =
            Array.isArray(mon.movesMeta) && mon.movesMeta.length > 0
              ? mon.movesMeta
              : mon.moves.map((name) => ({
                  name,
                  type: '',
                  category: '',
                  basePower: 0,
                  accuracy: null,
                  priority: 0,
                }));

          return (
            <article
              key={`${mon.lineId}-${idx}`}
              className="border border-[#28313C] bg-[#0B0E14] rounded p-3 flex flex-col gap-2.5 min-w-0"
            >
              {/* Cabeçalho: sprite, nome, nível/estágio, tipos, papel e evolução */}
              <div className="flex items-start gap-2.5 min-w-0">
                <PartySprite
                  dexNum={mon.dexNum}
                  species={mon.species}
                  spriteId={mon.spriteId}
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#F0F2F5] truncate" title={mon.species}>
                      {mon.species}
                    </h3>
                    <span className="font-mono text-[10px] text-[#38C8E8] shrink-0 whitespace-nowrap">
                      Nv.{level} · {getStageLabel(mon)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {mon.types.map((t) => (
                      <TypeBadge key={t} type={t} size="sm" />
                    ))}
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-mono leading-none ${ROLE_COLORS[mon.role]}`}
                    >
                      {ROLE_LABELS[mon.role]}
                    </span>
                    {mon.setLabel && (
                      <span className="text-[10px] font-mono text-[#6E7C8C] ml-0.5 truncate">
                        {mon.setLabel}
                      </span>
                    )}
                  </div>

                  <div className="text-[10px] font-mono">
                    {mon.nextEvolutionSpecies ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          Evolui → {mon.nextEvolutionSpecies}
                          {typeof mon.battlesUntilEvolution === 'number' &&
                          mon.battlesUntilEvolution > 0
                            ? ` (${mon.battlesUntilEvolution}v)`
                            : ' (próxima vitória)'}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[#6E7C8C]">Forma final</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Especificações competitivas: Item, Habilidade, Natureza, EVs, IVs */}
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-[#1D2430] pt-2 text-[11px]">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-[0.06em] text-[#6E7C8C]">Item</div>
                  <div className="flex items-center gap-1 font-mono text-[#E6ECF3] min-w-0">
                    {mon.item && (
                      <ItemSprite
                        name={mon.item}
                        className="w-4 h-4 object-contain shrink-0"
                        loading="lazy"
                      />
                    )}
                    <span className="truncate" title={mon.item || 'Sem item'}>
                      {mon.item || 'Sem item'}
                    </span>
                  </div>
                </div>

                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-[0.06em] text-[#6E7C8C]">
                    Habilidade
                  </div>
                  <div
                    className="font-mono text-[#E6ECF3] truncate"
                    title={mon.ability || '—'}
                  >
                    {mon.ability || '—'}
                  </div>
                </div>

                <div className="min-w-0 col-span-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[#6E7C8C]">
                      Natureza
                    </span>
                    <span
                      className="font-mono text-[11px] text-[#E6ECF3]"
                      title={formatNatureSummary(mon)}
                    >
                      {mon.nature || '—'}
                      {mon.naturePlus && mon.natureMinus ? (
                        <span className="ml-1 text-[10px]">
                          (
                          <span className="text-emerald-300">
                            +{STAT_NAME_SHORT[mon.naturePlus]}
                          </span>
                          ,{' '}
                          <span className="text-rose-300">
                            -{STAT_NAME_SHORT[mon.natureMinus]}
                          </span>
                          )
                        </span>
                      ) : mon.nature ? (
                        <span className="ml-1 text-[10px] text-[#6E7C8C]">(Neutra)</span>
                      ) : null}
                    </span>
                  </div>
                </div>

                <div className="min-w-0 col-span-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[#6E7C8C]">
                      EVs
                    </span>
                    <span
                      className="font-mono text-[10px] text-[#38C8E8] break-words text-right"
                      title={mon.evs || '—'}
                    >
                      {mon.evs || '—'}
                    </span>
                  </div>
                </div>

                <div className="min-w-0 col-span-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[#6E7C8C]">
                      IVs
                    </span>
                    <span
                      className={`font-mono text-[10px] text-right ${
                        ivSummary === '31 em tudo' ? 'text-[#8793A1]' : 'text-amber-300'
                      }`}
                    >
                      {ivSummary}
                    </span>
                  </div>
                </div>
              </div>

              {/* Atributos finais em batalha + EVs individuais + BST */}
              {mon.stats && (
                <div className="border-t border-[#1D2430] pt-2 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#6E7C8C]">
                    <span>Atributos finais (Nv.{level})</span>
                    {typeof mon.bst === 'number' && <span>BST {mon.bst}</span>}
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {STAT_COLUMNS.map(({ key, label }) => {
                      const isPlus = mon.naturePlus === key;
                      const isMinus = mon.natureMinus === key;
                      const evVal = mon.evsMap?.[key] ?? 0;
                      const finalVal = mon.stats![key];
                      const baseVal = mon.baseStats?.[key];
                      return (
                        <div
                          key={key}
                          className="rounded bg-[#111722] border border-[#1E2633] px-1 py-1 text-center"
                          title={
                            baseVal !== undefined
                              ? `${label}: ${finalVal} (Base ${baseVal} · ${evVal} EV · ${mon.ivsMap?.[key] ?? 31} IV)`
                              : `${label}: ${finalVal}`
                          }
                        >
                          <div
                            className={`text-[9px] font-mono uppercase leading-none ${
                              isPlus
                                ? 'text-emerald-300 font-bold'
                                : isMinus
                                  ? 'text-rose-300 font-bold'
                                  : 'text-[#6E7C8C]'
                            }`}
                          >
                            {label}
                            {isPlus ? '+' : isMinus ? '-' : ''}
                          </div>
                          <div className="text-[11px] font-mono font-bold tabular-nums text-[#F0F2F5] mt-0.5 leading-tight">
                            {finalVal}
                          </div>
                          <div
                            className={`text-[9px] font-mono tabular-nums leading-none mt-0.5 ${
                              evVal > 0 ? 'text-[#38C8E8]' : 'text-[#3D4958]'
                            }`}
                          >
                            {evVal > 0 ? evVal : '·'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 4 Golpes com tipo, categoria, poder e precisão */}
              <div className="border-t border-[#1D2430] pt-2 grid grid-cols-2 gap-1.5 mt-auto">
                {movesList.map((mv) => {
                  const cat = getCategoryShort(mv.category);
                  const typeKey = mv.type.toLowerCase();
                  const dotClass = TYPE_COLORS[typeKey] ?? 'bg-[#384657]';
                  const hasMeta = Boolean(mv.type);
                  return (
                    <div
                      key={mv.name}
                      className="rounded bg-[#141A24] border border-[#222B36] px-2 py-1 min-w-0"
                      title={
                        hasMeta
                          ? `${mv.name} · ${mv.type} · ${mv.category}${
                              mv.basePower > 0 ? ` · ${mv.basePower} BP` : ''
                            }${mv.accuracy ? ` · ${mv.accuracy}% Acc` : ' · Infalível'}${
                              mv.priority > 0
                                ? ` · Pri +${mv.priority}`
                                : mv.priority < 0
                                  ? ` · Pri ${mv.priority}`
                                  : ''
                            }`
                          : mv.name
                      }
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {hasMeta && (
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${dotClass.split(' ')[0]}`}
                            aria-hidden="true"
                          />
                        )}
                        <span className="text-[11px] font-mono font-medium text-[#E6ECF3] truncate">
                          {mv.name}
                        </span>
                      </div>
                      {hasMeta && (
                        <div className="flex items-center justify-between gap-1 text-[9px] font-mono text-[#8793A1] mt-0.5 leading-none">
                          <span className={cat.className}>
                            {mv.type} · {cat.label}
                          </span>
                          <span className="tabular-nums shrink-0">
                            {mv.basePower > 0 ? `${mv.basePower}` : '—'}
                            {mv.accuracy ? `/${mv.accuracy}%` : '/—'}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
