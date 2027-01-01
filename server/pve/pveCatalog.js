import showdownPkg from 'pokemon-showdown';
import { ROGUELIKE_EVOLUTION_LINES } from './roguelikeTowerEngine.js';
import {
  BALANCED_POKEMON_POOL,
  generateBalancedRandomMatchup,
  generateDailyBalancedMatchup,
  isLegendarySpecies,
} from './balancedRandomTeamBuilder.js';

const { Dex } = showdownPkg;

export const MAX_DAILY_RANKED_ATTEMPTS = 3;
export const TOWER_TOTAL_FLOORS = 15;

export const DIFFICULTY_MULTIPLIERS = {
  tactical: 1.0,
  advanced: 1.15,
  master: 1.3,
};

const DIFFICULTY_LABELS = {
  tactical: 'Tático',
  advanced: 'Avançado',
  master: 'Mestre',
};

export const SINGLES_SHOWDOWN_FORMAT =
  'gen9customgame@@@Species Clause,Sleep Clause Mod,OHKO Clause,Evasion Clause,Terastal Clause';
export const DOUBLES_SHOWDOWN_FORMAT =
  'gen9doublescustomgame@@@Species Clause,Item Clause=1,Picked Team Size=4,Adjust Level=50,Terastal Clause';
export const ROGUELIKE_SINGLES_FORMAT =
  'gen9championscustomgame@@@Species Clause,Sleep Clause Mod,OHKO Clause,Evasion Clause,Adjust Level=50,Terastal Clause';
export const ROGUELIKE_DOUBLES_FORMAT =
  'gen9championsdoublescustomgame@@@Species Clause,Item Clause=1,Picked Team Size=4,Adjust Level=50,Terastal Clause';
export const ROGUELIKE_AUGMENTS_SINGLES_FORMAT =
  'gen9championscustomgame@@@Species Clause,Sleep Clause Mod,OHKO Clause,Evasion Clause,Terastal Clause';
export const ROGUELIKE_AUGMENTS_DOUBLES_FORMAT =
  'gen9championsdoublescustomgame@@@Species Clause,Item Clause=1,Picked Team Size=4,Terastal Clause';

// ======================================================
// UTILITÁRIO DE EXTRAÇÃO DE PREVIEW DE POKÉPASTE
// ======================================================

const STAT_KEY_MAP = {
  hp: 'hp',
  atk: 'atk',
  def: 'def',
  spa: 'spa',
  spd: 'spd',
  spe: 'spe',
};

function parseSpreadToMap(spreadStr, fallback = 0) {
  const map = { hp: fallback, atk: fallback, def: fallback, spa: fallback, spd: fallback, spe: fallback };
  for (const part of String(spreadStr || '').split('/')) {
    const m = /^\s*(\d+)\s+(HP|Atk|Def|SpA|SpD|Spe)\s*$/i.exec(part);
    if (!m) continue;
    const key = STAT_KEY_MAP[m[2].toLowerCase()];
    if (key) map[key] = Number(m[1]) || 0;
  }
  return map;
}

function computePreviewStats(sp, evsMap, natureName, level) {
  if (!sp?.exists || !sp.baseStats) {
    return { stats: undefined, bst: undefined, naturePlus: null, natureMinus: null };
  }
  const nat = natureName ? Dex.natures.get(natureName) : null;
  const plus = nat?.exists && nat.plus ? nat.plus : null;
  const minus = nat?.exists && nat.minus ? nat.minus : null;
  const b = sp.baseStats;
  const spreadVals = [
    evsMap.hp || 0,
    evsMap.atk || 0,
    evsMap.def || 0,
    evsMap.spa || 0,
    evsMap.spd || 0,
    evsMap.spe || 0,
  ];
  const spreadTotal = spreadVals.reduce((acc, v) => acc + v, 0);
  const isChampionsSpSpread =
    spreadTotal > 0 && spreadTotal <= 66 && spreadVals.every((v) => v <= 32);

  const calcOther = (key, base) => {
    const raw = isChampionsSpSpread
      ? base + 20 + (evsMap[key] || 0)
      : Math.floor(((2 * base + 31 + Math.floor((evsMap[key] || 0) / 4)) * level) / 100) + 5;
    if (plus === key) return Math.floor((raw * 11) / 10);
    if (minus === key) return Math.floor((raw * 9) / 10);
    return raw;
  };
  const hp =
    b.hp === 1
      ? 1
      : isChampionsSpSpread
        ? b.hp + 75 + (evsMap.hp || 0)
        : Math.floor(((2 * b.hp + 31 + Math.floor((evsMap.hp || 0) / 4)) * level) / 100) + level + 10;
  const stats = {
    hp,
    atk: calcOther('atk', b.atk),
    def: calcOther('def', b.def),
    spa: calcOther('spa', b.spa),
    spd: calcOther('spd', b.spd),
    spe: calcOther('spe', b.spe),
  };
  const bst = b.hp + b.atk + b.def + b.spa + b.spd + b.spe;
  return { stats, bst, naturePlus: plus, natureMinus: minus };
}

export function parseTeamPreviewSummary(pokePasteText, defaultLevel = 50) {
  const blocks = String(pokePasteText || '')
    .trim()
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.slice(0, 6).map((block) => {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const header = lines[0] || '';
    const [speciesAndNick, itemRaw] = header.split('@').map((s) => s.trim());
    let species = speciesAndNick.replace(/\s*\((M|F)\)\s*$/i, '').trim();
    const parenMatch = /\(([^()]+)\)$/.exec(species);
    if (parenMatch) {
      species = parenMatch[1].trim();
    }

    const sp = Dex.species.get(species);
    const dexNum = sp && sp.exists ? sp.num : 0;
    const types = sp && sp.exists && sp.types ? sp.types : ['Normal'];
    const abilityLine = lines.find((l) => /^Ability:/i.test(l));
    const levelLine = lines.find((l) => /^Level:/i.test(l));
    const evsLine = lines.find((l) => /^EVs:/i.test(l));
    const natureLine = lines.find((l) => /^[A-Za-z]+\s+Nature$/i.test(l));
    const moves = lines
      .filter((l) => l.startsWith('-'))
      .map((l) => l.replace(/^-\s*/, '').trim())
      .slice(0, 4);

    const statsLevel = levelLine
      ? Math.max(1, Math.min(100, Number(levelLine.replace(/^Level:\s*/i, '').trim()) || defaultLevel))
      : defaultLevel;
    const evsText = evsLine ? evsLine.replace(/^EVs:\s*/i, '').trim() : null;
    const evsMap = parseSpreadToMap(evsText, 0);
    const natureName = natureLine ? natureLine.replace(/\s+Nature$/i, '').trim() : null;
    const { stats, bst, naturePlus, natureMinus } = computePreviewStats(sp, evsMap, natureName, statsLevel);

    const movesMeta = moves.map((mvName) => {
      const mv = Dex.moves.get(mvName);
      if (!mv || !mv.exists) {
        return { name: mvName, type: 'Normal', category: 'Status', basePower: 0, accuracy: null, priority: 0 };
      }
      return {
        name: mv.name,
        type: mv.type || 'Normal',
        category: mv.category || 'Status',
        basePower: mv.basePower || 0,
        accuracy: mv.accuracy === true ? null : typeof mv.accuracy === 'number' ? mv.accuracy : null,
        priority: mv.priority || 0,
      };
    });

    const itemObj = itemRaw ? Dex.items.get(itemRaw) : null;
    const megaEntries =
      itemObj?.exists && itemObj.megaStone && typeof itemObj.megaStone === 'object'
        ? Object.entries(itemObj.megaStone)
        : [];
    const megaMatch =
      megaEntries.find(
        ([baseSp]) => Dex.toID(baseSp) === Dex.toID(sp && sp.exists ? sp.name : species)
      ) || null;
    const megaFormSpecies = megaMatch ? megaMatch[1] : null;

    return {
      species: sp && sp.exists ? sp.name : species,
      speciesId: sp && sp.exists ? sp.id : species.toLowerCase().replace(/[^a-z0-9]/g, ''),
      spriteId: sp && sp.exists && sp.spriteid ? sp.spriteid : species.toLowerCase().replace(/[^a-z0-9-]/g, ''),
      dexNum,
      types,
      item: itemRaw || null,
      ability: abilityLine ? abilityLine.replace(/^Ability:\s*/i, '').trim() : null,
      teraType: null,
      nature: natureName,
      naturePlus,
      natureMinus,
      evs: evsText,
      evsMap,
      stats,
      statsLevel,
      bst,
      moves,
      movesMeta,
      isMegaHolder: Boolean(megaFormSpecies),
      megaFormSpecies,
    };
  });
}

// ======================================================
// CATÁLOGO DE DESAFIOS DIÁRIOS (EQUIPES ALEATÓRIAS BALANCEADAS)
// ======================================================

const DAILY_CHALLENGE_TEMPLATES = [
  {
    templateId: 'vgc-duelo-tatico',
    title: 'Desafio Tático VGC',
    subtitle: 'Doubles VGC · Equipes Aleatórias Balanceadas',
    format: 'doubles',
    showdownFormat: DOUBLES_SHOWDOWN_FORMAT,
    formatLabel: 'Doubles VGC (4 de 6 · Nv. 50)',
    difficulty: 'advanced',
    opponentName: 'Comandante Kael',
    opponentTitle: 'Estrategista de Duplas',
    archetype: 'Aleatório Balanceado',
    briefing: '',
    rulesSummary: ['Doubles 4v4 (Team Preview de 6)', 'Nível ajustado para 50', 'Species & Item Clause', 'Mega Evolução liberada (1 por time)', 'Sem Terastallization'],
    rentalTeamName: 'Rental Aleatório · Doubles VGC',
  },
  {
    templateId: 'singles-duelo-tatico',
    title: 'Desafio Tático Singles',
    subtitle: 'Singles 6v6 · Equipes Aleatórias Balanceadas',
    format: 'singles',
    showdownFormat: SINGLES_SHOWDOWN_FORMAT,
    formatLabel: 'Singles 6v6 (Gen 9 Competitivo)',
    difficulty: 'advanced',
    opponentName: 'Dra. Helena',
    opponentTitle: 'Analista Competitiva',
    archetype: 'Aleatório Balanceado',
    briefing: '',
    rulesSummary: ['Singles 6v6', 'Species Clause & Sleep Clause', 'Mega Evolução liberada (1 por time)', 'Sem Terastallization'],
    rentalTeamName: 'Rental Aleatório · Singles 6v6',
  },
  {
    templateId: 'vgc-arena-mestre',
    title: 'Arena dos Mestres VGC',
    subtitle: 'Doubles VGC · Equipes Aleatórias Balanceadas',
    format: 'doubles',
    showdownFormat: DOUBLES_SHOWDOWN_FORMAT,
    formatLabel: 'Doubles VGC (4 de 6 · Nv. 50)',
    difficulty: 'master',
    opponentName: 'Oráculo Mirella',
    opponentTitle: 'Mestra Tática',
    archetype: 'Aleatório Balanceado',
    briefing: '',
    rulesSummary: ['Doubles 4v4 (Team Preview de 6)', 'Nível ajustado para 50', 'Species & Item Clause', 'Mega Evolução liberada (1 por time)', 'Sem Terastallization'],
    rentalTeamName: 'Rental Aleatório · Doubles VGC',
  },
  {
    templateId: 'singles-maratona',
    title: 'Duelo da Liga Singles',
    subtitle: 'Singles 6v6 · Equipes Aleatórias Balanceadas',
    format: 'singles',
    showdownFormat: SINGLES_SHOWDOWN_FORMAT,
    formatLabel: 'Singles 6v6 (Gen 9 Competitivo)',
    difficulty: 'advanced',
    opponentName: 'Capitão Nereo',
    opponentTitle: 'Veterano da Liga',
    archetype: 'Aleatório Balanceado',
    briefing: '',
    rulesSummary: ['Singles 6v6', 'Species Clause & Sleep Clause', 'Mega Evolução liberada (1 por time)', 'Sem Terastallization'],
    rentalTeamName: 'Rental Aleatório · Singles 6v6',
  },
  {
    templateId: 'vgc-cupula',
    title: 'Copa Relâmpago VGC',
    subtitle: 'Doubles VGC · Equipes Aleatórias Balanceadas',
    format: 'doubles',
    showdownFormat: DOUBLES_SHOWDOWN_FORMAT,
    formatLabel: 'Doubles VGC (4 de 6 · Nv. 50)',
    difficulty: 'master',
    opponentName: 'Inquisidor Solano',
    opponentTitle: 'Desafiante de Elite',
    archetype: 'Aleatório Balanceado',
    briefing: '',
    rulesSummary: ['Doubles 4v4 (Team Preview de 6)', 'Nível ajustado para 50', 'Species & Item Clause', 'Mega Evolução liberada (1 por time)', 'Sem Terastallization'],
    rentalTeamName: 'Rental Aleatório · Doubles VGC',
  },
  {
    templateId: 'singles-bastião',
    title: 'Prova de Equilíbrio Singles',
    subtitle: 'Singles 6v6 · Equipes Aleatórias Balanceadas',
    format: 'singles',
    showdownFormat: SINGLES_SHOWDOWN_FORMAT,
    formatLabel: 'Singles 6v6 (Gen 9 Competitivo)',
    difficulty: 'advanced',
    opponentName: 'Guardião Darius',
    opponentTitle: 'Desafiante da Fronteira',
    archetype: 'Aleatório Balanceado',
    briefing: '',
    rulesSummary: ['Singles 6v6', 'Species Clause & Sleep Clause', 'Mega Evolução liberada (1 por time)', 'Sem Terastallization'],
    rentalTeamName: 'Rental Aleatório · Singles 6v6',
  },
  {
    templateId: 'vgc-fronteira',
    title: 'Fronteira em Duplas',
    subtitle: 'Doubles VGC · Equipes Aleatórias Balanceadas',
    format: 'doubles',
    showdownFormat: DOUBLES_SHOWDOWN_FORMAT,
    formatLabel: 'Doubles VGC (4 de 6 · Nv. 50)',
    difficulty: 'advanced',
    opponentName: 'Baronesa Freya',
    opponentTitle: 'Comandante da Fronteira',
    archetype: 'Aleatório Balanceado',
    briefing: '',
    rulesSummary: ['Doubles 4v4 (Team Preview de 6)', 'Nível ajustado para 50', 'Species & Item Clause', 'Mega Evolução liberada (1 por time)', 'Sem Terastallization'],
    rentalTeamName: 'Rental Aleatório · Doubles VGC',
  },
  {
    templateId: 'singles-cupula',
    title: 'Cúpula Singles',
    subtitle: 'Singles 6v6 · Equipes Aleatórias Balanceadas',
    format: 'singles',
    showdownFormat: SINGLES_SHOWDOWN_FORMAT,
    formatLabel: 'Singles 6v6 (Gen 9 Competitivo)',
    difficulty: 'master',
    opponentName: 'Campeã Valéria',
    opponentTitle: 'Mestra da Arena',
    archetype: 'Aleatório Balanceado',
    briefing: '',
    rulesSummary: ['Singles 6v6', 'Species Clause & Sleep Clause', 'Mega Evolução liberada (1 por time)', 'Sem Terastallization'],
    rentalTeamName: 'Rental Aleatório · Singles 6v6',
  },
];

// ======================================================
// TORRE DE CHEFES PROGRESSIVA (15 ANDARES · 3 SETORES)
// ======================================================

export const TOWER_SECTORS = [
  {
    id: 'regional',
    name: 'Circuito Regional',
    floorsRange: [1, 5],
    difficulty: 'tactical',
    powerTarget: 11,
    description: 'Fundamentos competitivos de Singles e Doubles com elencos aleatórios balanceados.',
  },
  {
    id: 'high-tier',
    name: 'Alto Escalão',
    floorsRange: [6, 10],
    difficulty: 'advanced',
    powerTarget: 12,
    description: 'Leitura de trocas, controle de velocidade e coordenação de duplas em confrontos avançados.',
  },
  {
    id: 'summit',
    name: 'Cúpula dos Campeões',
    floorsRange: [11, 15],
    difficulty: 'master',
    powerTarget: 13,
    description: 'Desafiantes de elite com equipes balanceadas de alto nível em Singles e VGC.',
  },
];

const TOWER_FLOOR_DEFS = [
  { floor: 1, sectorId: 'regional', format: 'singles', bossName: 'Rival Lucas', bossTitle: 'Desafiante de Abertura', archetype: 'Aleatório Balanceado', modifier: 'Padrão Singles 6v6' },
  { floor: 2, sectorId: 'regional', format: 'doubles', bossName: 'Dupla Clara & Bento', bossTitle: 'Táticos de Dupla', archetype: 'Aleatório Balanceado', modifier: 'Doubles VGC · 4 de 6 (Nv. 50)' },
  { floor: 3, sectorId: 'regional', format: 'singles', bossName: 'Engenheiro Ravi', bossTitle: 'Estrategista Regional', archetype: 'Aleatório Balanceado', modifier: 'Padrão Singles 6v6' },
  { floor: 4, sectorId: 'regional', format: 'doubles', bossName: 'Baronesa Freya', bossTitle: 'Vanguarda de Duplas', archetype: 'Aleatório Balanceado', modifier: 'Doubles VGC · 4 de 6 (Nv. 50)' },
  { floor: 5, sectorId: 'regional', format: 'doubles', isMilestone: true, bossName: 'Líder Kael', bossTitle: 'Chefe do Circuito Regional', archetype: 'Aleatório Balanceado', modifier: 'Chefe de Marco · Setor Regional' },

  { floor: 6, sectorId: 'high-tier', format: 'singles', bossName: 'Dra. Helena', bossTitle: 'Analista do Alto Escalão', archetype: 'Aleatório Balanceado', modifier: 'Singles 6v6 · Alto Escalão' },
  { floor: 7, sectorId: 'high-tier', format: 'doubles', bossName: 'Almirante Nereo', bossTitle: 'Comandante de Duplas', archetype: 'Aleatório Balanceado', modifier: 'Doubles VGC · Alto Escalão' },
  { floor: 8, sectorId: 'high-tier', format: 'singles', bossName: 'Guardião Darius', bossTitle: 'Defensor da Torre', archetype: 'Aleatório Balanceado', modifier: 'Singles 6v6 · Alto Escalão' },
  { floor: 9, sectorId: 'high-tier', format: 'doubles', bossName: 'Oráculo Mirella', bossTitle: 'Estrategista de Elite', archetype: 'Aleatório Balanceado', modifier: 'Doubles VGC · Alto Escalão' },
  { floor: 10, sectorId: 'high-tier', format: 'singles', isMilestone: true, bossName: 'General Valéria', bossTitle: 'Chefe do Alto Escalão', archetype: 'Aleatório Balanceado', modifier: 'Chefe de Marco · Alto Escalão' },

  { floor: 11, sectorId: 'summit', format: 'doubles', bossName: 'Inquisidor Solano', bossTitle: 'Guardião da Cúpula', archetype: 'Aleatório Balanceado', modifier: 'Doubles VGC · Cúpula' },
  { floor: 12, sectorId: 'summit', format: 'singles', bossName: 'Capitão Nereo (Apex)', bossTitle: 'Veterano da Cúpula', archetype: 'Aleatório Balanceado', modifier: 'Singles 6v6 · Cúpula' },
  { floor: 13, sectorId: 'summit', format: 'doubles', bossName: 'Comandante Kael (Apex)', bossTitle: 'Estrategista Supremo', archetype: 'Aleatório Balanceado', modifier: 'Doubles VGC · Cúpula' },
  { floor: 14, sectorId: 'summit', format: 'singles', bossName: 'Estrategista Íris', bossTitle: 'Soberana do Equilíbrio', archetype: 'Aleatório Balanceado', modifier: 'Singles 6v6 · Cúpula' },
  { floor: 15, sectorId: 'summit', format: 'doubles', isMilestone: true, bossName: 'Campeã Suprema Cynthia', bossTitle: 'Soberana da Torre GLS', archetype: 'Aleatório Balanceado', modifier: 'Chefe Final · Coroação da Torre' },
];

export function getTodayDateKey(now = new Date()) {
  // Usa fuso operacional UTC-3 (Brasília) para virada natural à meia-noite no Brasil
  const offsetMs = -3 * 60 * 60 * 1000;
  const shifted = new Date(now.getTime() + offsetMs);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentWeekKey(now = new Date()) {
  // Semana ISO (Segunda a Domingo) ancorada no fuso UTC-3 (Brasília)
  const offsetMs = -3 * 60 * 60 * 1000;
  const shifted = new Date(now.getTime() + offsetMs);
  const date = new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate())
  );
  const dayNum = date.getUTCDay() || 7; // Segunda = 1 .. Domingo = 7
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

const WEEKLY_TOWER_THEMES = [
  'Circuito da Fronteira',
  'Temporada do Eclipse',
  'Torneio da Cidadela',
  'Desafio do Horizonte',
  'Expedição da Cúpula',
  'Liga da Aurora',
  'Copa do Bastião',
  'Rota dos Veteranos',
];

const SINGLES_TOWER_THEMES = [
  'Arena dos Duelos',
  'Circuito Solo',
  'Trilha dos Estrategistas',
  'Torneio das Sombras',
  'Desafio 1v1',
  'Rota dos Campeões',
  'Bastilha dos Hazards',
  'Cúpula do Duelo',
];

function getIsoWeekMondayUtc(year, week) {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4.getTime() - (jan4Day - 1) * 86400000);
  return new Date(week1Monday.getTime() + (week - 1) * 7 * 86400000);
}

function parseDayIndexFromDateKey(dateKey) {
  const [y, m, d] = String(dateKey || '2026-01-01').split('-').map(Number);
  const utcMs = Date.UTC(y || 2026, (m || 1) - 1, d || 1);
  return Math.floor(utcMs / 86400000);
}

export function getDailyTowerSummary(dateKey = getTodayDateKey(), format = 'doubles') {
  const safeDateKey = isValidDateKey(dateKey) ? dateKey : getTodayDateKey();
  const [yearStr, monthStr, dayStr] = safeDateKey.split('-');
  const year = Number(yearStr) || 2026;
  const month = Number(monthStr) || 1;
  const day = Number(dayStr) || 1;

  const dayIndex = parseDayIndexFromDateKey(safeDateKey);
  const yearStartIndex = Math.floor(Date.UTC(year, 0, 1) / 86400000);
  const dayOfYear = Math.max(1, dayIndex - yearStartIndex + 1);
  const doublesThemeIndex =
    ((dayIndex % WEEKLY_TOWER_THEMES.length) + WEEKLY_TOWER_THEMES.length) %
    WEEKLY_TOWER_THEMES.length;
  const singlesThemeIndex =
    (((dayIndex + 3) % SINGLES_TOWER_THEMES.length) + SINGLES_TOWER_THEMES.length) %
    SINGLES_TOWER_THEMES.length;

  const doublesThemeName = WEEKLY_TOWER_THEMES[doublesThemeIndex];
  const singlesThemeName = SINGLES_TOWER_THEMES[singlesThemeIndex];
  const normalizedFormat = format === 'singles' ? 'singles' : 'doubles';

  return {
    dateKey: safeDateKey,
    weekKey: safeDateKey,
    year,
    dayOfYear,
    weekNumber: dayOfYear,
    themeName: normalizedFormat === 'singles' ? singlesThemeName : doublesThemeName,
    singlesThemeName,
    doublesThemeName,
    dateRangeLabel: `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`,
    resetLabel: 'Renova todos os dias à meia-noite',
  };
}

export function getWeeklyTowerSummary(cycleKey = getTodayDateKey()) {
  if (typeof cycleKey === 'string' && /^\d{4}-W\d{2}$/.test(cycleKey)) {
    const [yearStr, weekStr] = cycleKey.split('-W');
    const year = Number(yearStr) || 2026;
    const weekNumber = Number(weekStr) || 1;
    const monday = getIsoWeekMondayUtc(year, weekNumber);
    const sunday = new Date(monday.getTime() + 6 * 86400000);
    const fmt = (d) =>
      `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const sequentialWeek = year * 53 + weekNumber;
    const themeIndex = sequentialWeek % WEEKLY_TOWER_THEMES.length;
    return {
      dateKey: cycleKey,
      weekKey: cycleKey,
      year,
      dayOfYear: weekNumber,
      weekNumber,
      themeName: WEEKLY_TOWER_THEMES[themeIndex],
      dateRangeLabel: `${fmt(monday)} a ${fmt(sunday)}`,
      resetLabel: 'Renova todos os dias à meia-noite',
    };
  }
  return getDailyTowerSummary(cycleKey);
}

export function isValidDateKey(dateKey) {
  return typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey);
}

export function getPreviousDateKey(dateKey) {
  if (!isValidDateKey(dateKey)) return '';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function hashDateKey(dateKey) {
  let h = 2166136261;
  const str = String(dateKey || '2026-01-01');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const towerFloorsCache = new Map();

export function getTowerFloorsForDate(dateKey = getTodayDateKey()) {
  const safeKey = isValidDateKey(dateKey) ? dateKey : getTodayDateKey();
  if (towerFloorsCache.has(safeKey)) {
    return towerFloorsCache.get(safeKey);
  }

  const built = TOWER_FLOOR_DEFS.map((def) => {
    const sector = TOWER_SECTORS.find((s) => s.id === def.sectorId) || TOWER_SECTORS[0];
    const isDoubles = def.format === 'doubles';
    const showdownFormat = isDoubles ? DOUBLES_SHOWDOWN_FORMAT : SINGLES_SHOWDOWN_FORMAT;
    const matchup = generateBalancedRandomMatchup({
      seedKey: `tower-${safeKey}-floor-${def.floor}`,
      format: def.format,
      powerTarget: sector.powerTarget || 12,
    });

    const rentalTeamName = isDoubles
      ? `Rental Aleatório · ${sector.name} (VGC)`
      : `Rental Aleatório · ${sector.name} (Singles)`;

    return {
      floor: def.floor,
      sectorId: sector.id,
      sectorName: sector.name,
      isMilestone: Boolean(def.isMilestone),
      checkpointFloor: def.floor >= 11 ? 11 : def.floor >= 6 ? 6 : 1,
      format: def.format,
      formatLabel: isDoubles ? 'Doubles VGC (4 de 6 · Nv. 50)' : 'Singles 6v6',
      showdownFormat,
      difficulty: sector.difficulty,
      difficultyLabel: DIFFICULTY_LABELS[sector.difficulty],
      bossName: def.bossName,
      bossTitle: def.bossTitle,
      archetype: def.archetype,
      modifier: def.modifier,
      opponentTeamPaste: matchup.opponentTeamPaste,
      opponentPreview: parseTeamPreviewSummary(matchup.opponentTeamPaste),
      rentalTeamName,
      rentalTeamPaste: matchup.rentalTeamPaste,
      rentalPreview: parseTeamPreviewSummary(matchup.rentalTeamPaste),
    };
  });

  // Mantém cache leve apenas dos últimos dias
  if (towerFloorsCache.size > 5) {
    towerFloorsCache.clear();
  }
  towerFloorsCache.set(safeKey, built);
  return built;
}

export const TOWER_FLOORS = getTowerFloorsForDate(getTodayDateKey());

export function getTowerFloor(floorNumber, dateKey = getTodayDateKey()) {
  const num = Number(floorNumber);
  const floors = getTowerFloorsForDate(dateKey);
  return floors.find((f) => f.floor === num) || null;
}

export function getTowerFloorMeta(floorNumber, cycleKey = getTodayDateKey(), format = 'doubles') {
  const num = Math.max(1, Math.min(TOWER_FLOOR_DEFS.length, Number(floorNumber) || 1));
  const def = TOWER_FLOOR_DEFS.find((d) => d.floor === num) || TOWER_FLOOR_DEFS[0];
  const sector = TOWER_SECTORS.find((s) => s.id === def.sectorId) || TOWER_SECTORS[0];

  // Rotaciona os chefes dentro de cada setor todo dia, com deslocamento próprio entre Singles e Doubles
  const sectorDefs = TOWER_FLOOR_DEFS.filter((d) => d.sectorId === sector.id);
  const localIdx = sectorDefs.findIndex((d) => d.floor === num);
  const summary = getWeeklyTowerSummary(cycleKey);
  const sectorIdx = TOWER_SECTORS.findIndex((s) => s.id === sector.id);
  const rotationCounter = isValidDateKey(summary.dateKey)
    ? parseDayIndexFromDateKey(summary.dateKey)
    : summary.year * 53 + summary.weekNumber;
  const formatOffset = format === 'singles' ? 2 : 0;
  const shift =
    (((rotationCounter + Math.max(0, sectorIdx) + formatOffset) % sectorDefs.length) +
      sectorDefs.length) %
    sectorDefs.length;
  const rotatedBossDef =
    localIdx >= 0 ? sectorDefs[(localIdx + shift) % sectorDefs.length] : def;

  return {
    floor: def.floor,
    sectorId: sector.id,
    sectorName: sector.name,
    isMilestone: Boolean(def.isMilestone),
    difficulty: sector.difficulty,
    difficultyLabel: DIFFICULTY_LABELS[sector.difficulty] || 'Tático',
    bossName: rotatedBossDef.bossName,
    bossTitle: rotatedBossDef.bossTitle,
  };
}

// ======================================================
// GERADOR DETERMINÍSTICO DO DESAFIO DIÁRIO + PONTUAÇÃO
// ======================================================

// ======================================================
// TEMAS DO DESAFIO DIÁRIO (Copa Pequena, Regional, Mono Type)
// ======================================================

const DAILY_THEME_REGIONS = [
  { id: 'kanto', label: 'Kanto', min: 1, max: 151 },
  { id: 'johto', label: 'Johto', min: 152, max: 251 },
  { id: 'hoenn', label: 'Hoenn', min: 252, max: 386 },
  { id: 'sinnoh', label: 'Sinnoh', min: 387, max: 493 },
  { id: 'unova', label: 'Unova', min: 494, max: 649 },
  { id: 'kalos', label: 'Kalos', min: 650, max: 721 },
  { id: 'alola', label: 'Alola', min: 722, max: 809 },
  { id: 'galar', label: 'Galar', min: 810, max: 898 },
  { id: 'hisui', label: 'Hisui', min: 899, max: 905 },
  { id: 'paldea', label: 'Paldea', min: 906, max: 1025 },
];

/**
 * Resolve a região verdadeira de qualquer espécie, respeitando formas regionais
 * (ex.: Tauros-Paldea-* -> paldea, Ninetales-Alola -> alola, Weezing-Galar -> galar,
 * Arcanine-Hisui -> hisui, Ursaluna-Bloodmoon -> paldea) em vez de usar apenas o nº base da Dex.
 */
export function resolvePokemonRegionId(speciesName) {
  const sp = Dex.species.get(speciesName);
  if (!sp?.exists) return null;
  const forme = String(sp.forme || '').toLowerCase();
  if (forme.startsWith('alola')) return 'alola';
  if (forme.startsWith('galar')) return 'galar';
  if (forme.startsWith('hisui') || (sp.num === 550 && forme === 'white-striped')) return 'hisui';
  if (forme.startsWith('paldea')) return 'paldea';
  if (sp.num === 901 && forme === 'bloodmoon') return 'paldea';
  for (const r of DAILY_THEME_REGIONS) {
    if (sp.num >= r.min && sp.num <= r.max) return r.id;
  }
  return null;
}

function countDistinctNonLegendaryBaseSpecies(pool) {
  const baseKeys = new Set();
  for (const e of pool) {
    if (isLegendarySpecies(e.species)) continue;
    const sp = Dex.species.get(e.species);
    if (!sp?.exists) continue;
    baseKeys.add(Dex.toID(sp.baseSpecies || sp.name));
  }
  return baseKeys.size;
}

const DAILY_THEME_TYPES = [
  ['Fire', 'Fogo'], ['Water', 'Água'], ['Grass', 'Planta'], ['Electric', 'Elétrico'],
  ['Psychic', 'Psíquico'], ['Dark', 'Sombrio'], ['Fairy', 'Fada'], ['Steel', 'Aço'],
  ['Dragon', 'Dragão'], ['Fighting', 'Lutador'], ['Flying', 'Voador'], ['Ground', 'Terra'],
  ['Ghost', 'Fantasma'], ['Normal', 'Normal'], ['Poison', 'Veneno'], ['Bug', 'Inseto'],
  ['Ice', 'Gelo'], ['Rock', 'Pedra'],
];

/**
 * Verifica se dois tipos formam um confronto Mono Type 100% neutro e justo:
 * - Nunca o mesmo tipo contra ele mesmo;
 * - Sem super efetividade (2x), resistência (0.5x) ou imunidade (0x) em nenhum dos sentidos.
 */
export function isNeutralMonoTypeMatchup(typeA, typeB) {
  if (!typeA || !typeB || typeA === typeB) return false;
  const infoA = Dex.types.get(typeA);
  const infoB = Dex.types.get(typeB);
  if (!infoA?.exists || !infoB?.exists) return false;
  const bTakesA = infoB.damageTaken?.[typeA] ?? 0;
  const aTakesB = infoA.damageTaken?.[typeB] ?? 0;
  return bTakesA === 0 && aTakesB === 0;
}

let littleCupPoolCache = null;
function getLittleCupPool() {
  if (littleCupPoolCache) return littleCupPoolCache;
  const out = [];
  const seen = new Set();
  for (const line of ROGUELIKE_EVOLUTION_LINES) {
    for (const stage of line.stages || []) {
      if (!stage || stage.isBranched || !stage.singles || !stage.doubles) continue;
      const sp = Dex.species.get(stage.species);
      // Little Cup autêntico: apenas estágio inicial que ainda evolui
      if (!sp?.exists || sp.prevo || !sp.evos?.length || seen.has(sp.id)) continue;
      seen.add(sp.id);
      const evs = String(stage.singles.evs || '');
      const role = /252 (Atk|SpA)/.test(evs) ? (/252 Atk/.test(evs) ? 'physical' : 'special') : 'bulky';
      out.push({ species: stage.species, role, power: 2, singles: stage.singles, doubles: stage.doubles });
    }
  }
  littleCupPoolCache = out;
  return out;
}

export function resolveDailyTheme(dateKey, format) {
  const dayIndex = Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / 86400000);
  const salt = format === 'doubles' ? 3 : 0;
  const slot = (((dayIndex + salt) % 7) + 7) % 7;
  const rot = Math.floor(dayIndex / 7) + salt;
  if (slot === 1) {
    const pool = getLittleCupPool();
    if (pool.length >= 14) {
      return {
        id: 'little-cup',
        label: 'Little Cup',
        hint: 'Só Pokémon de estágio inicial que ainda evoluem',
        allowMega: false,
        pool,
      };
    }
  }
  if (slot === 2 || slot === 5) {
    const oppIdx =
      (((rot * 2 + slot) % DAILY_THEME_TYPES.length) + DAILY_THEME_TYPES.length) %
      DAILY_THEME_TYPES.length;
    const [oppTypeEn, oppTypePt] = DAILY_THEME_TYPES[oppIdx];
    const opponentPool = BALANCED_POKEMON_POOL.filter((e) =>
      Dex.species.get(e.species).types.includes(oppTypeEn)
    );
    const neutralPlayerCandidates = DAILY_THEME_TYPES.filter(([candEn]) => {
      if (!isNeutralMonoTypeMatchup(candEn, oppTypeEn)) return false;
      const candPool = BALANCED_POKEMON_POOL.filter((e) =>
        Dex.species.get(e.species).types.includes(candEn)
      );
      return candPool.length >= 14;
    });
    if (opponentPool.length >= 14 && neutralPlayerCandidates.length > 0) {
      const playerPickIdx =
        (((rot * 3 + slot + dayIndex) % neutralPlayerCandidates.length) +
          neutralPlayerCandidates.length) %
        neutralPlayerCandidates.length;
      const [playerTypeEn, playerTypePt] = neutralPlayerCandidates[playerPickIdx];
      const playerPool = BALANCED_POKEMON_POOL.filter((e) =>
        Dex.species.get(e.species).types.includes(playerTypeEn)
      );
      return {
        id: `mono-${playerTypeEn.toLowerCase()}-vs-${oppTypeEn.toLowerCase()}`,
        label: `Mono Type · ${playerTypePt} vs ${oppTypePt}`,
        hint: `Seu time: Mono ${playerTypePt} · Oponente: Mono ${oppTypePt} (duelo neutro)`,
        allowMega: true,
        playerType: playerTypeEn,
        opponentType: oppTypeEn,
        pool: opponentPool,
        opponentPool,
        playerPool,
      };
    }
  }
  if (slot === 3 || slot === 6) {
    const oppIdx =
      (((rot + slot) % DAILY_THEME_REGIONS.length) + DAILY_THEME_REGIONS.length) %
      DAILY_THEME_REGIONS.length;
    const oppRegion = DAILY_THEME_REGIONS[oppIdx];
    const opponentPool = BALANCED_POKEMON_POOL.filter(
      (e) => resolvePokemonRegionId(e.species) === oppRegion.id
    );
    const playerRegionCandidates = DAILY_THEME_REGIONS.filter((cand) => {
      if (cand.id === oppRegion.id) return false;
      const candPool = BALANCED_POKEMON_POOL.filter(
        (e) => resolvePokemonRegionId(e.species) === cand.id
      );
      return candPool.length >= 18 && countDistinctNonLegendaryBaseSpecies(candPool) >= 18;
    });
    if (opponentPool.length >= 14 && playerRegionCandidates.length > 0) {
      const playerPickIdx =
        (((rot * 3 + slot + dayIndex) % playerRegionCandidates.length) +
          playerRegionCandidates.length) %
        playerRegionCandidates.length;
      const playerRegion = playerRegionCandidates[playerPickIdx];
      const playerPool = BALANCED_POKEMON_POOL.filter(
        (e) => resolvePokemonRegionId(e.species) === playerRegion.id
      );
      return {
        id: `regional-${playerRegion.id}-vs-${oppRegion.id}`,
        label: `Regional · ${playerRegion.label} vs ${oppRegion.label}`,
        hint: `Seu time: ${playerRegion.label} · Oponente: ${oppRegion.label}`,
        allowMega: true,
        playerRegion: playerRegion.id,
        opponentRegion: oppRegion.id,
        pool: opponentPool,
        opponentPool,
        playerPool,
      };
    }
  }
  return null;
}

export function getDailyEntryKey(dateKey, format) {
  const safeKey = isValidDateKey(dateKey) ? dateKey : getTodayDateKey();
  if (format === 'singles' || format === 'doubles') {
    return `${safeKey}:${format}`;
  }
  return safeKey;
}

const dailyChallengeCache = new Map();

export function getDailyChallengeForDate(
  dateKey = getTodayDateKey(),
  format = null,
  userId = null
) {
  const safeKey = isValidDateKey(dateKey) ? dateKey : getTodayDateKey();
  const normalizedFormat = format === 'singles' || format === 'doubles' ? format : null;
  const userScope = userId ? String(userId) : 'shared';
  const cacheKey = `${safeKey}:${normalizedFormat || 'auto'}:${userScope}`;
  if (dailyChallengeCache.has(cacheKey)) {
    return dailyChallengeCache.get(cacheKey);
  }

  const pool = normalizedFormat
    ? DAILY_CHALLENGE_TEMPLATES.filter((t) => t.format === normalizedFormat)
    : DAILY_CHALLENGE_TEMPLATES;

  const seed = hashDateKey(normalizedFormat ? `${safeKey}:${normalizedFormat}` : safeKey);
  const dayIndex = Math.floor(Date.parse(`${safeKey}T00:00:00Z`) / 86400000);
  const idx = Math.abs(dayIndex + (seed % 3)) % pool.length;
  const tpl = pool[idx];

  const theme = resolveDailyTheme(safeKey, tpl.format);
  const matchup = generateDailyBalancedMatchup({
    poolOverride: theme ? theme.pool : null,
    opponentPoolOverride: theme?.opponentPool || null,
    playerPoolOverride: theme?.playerPool || null,
    guaranteeMega: theme ? theme.allowMega !== false : true,
    seedKey: `daily-${safeKey}-${tpl.format}-${tpl.templateId}${theme ? `-${theme.id}` : ''}`,
    playerSeedKey: userId
      ? `daily-player-${safeKey}-${tpl.format}-${tpl.templateId}${theme ? `-${theme.id}` : ''}-${userScope}`
      : null,
    format: tpl.format,
    rentalCount: 3,
    powerTarget: 12,
  });

  const previewLevel = tpl.format === 'doubles' ? 50 : 100;
  const rentalOptions = matchup.rentalOptions.map((opt) => ({
    id: opt.id,
    index: opt.index,
    name: opt.name,
    pokePasteText: opt.pokePasteText,
    preview: parseTeamPreviewSummary(opt.pokePasteText, previewLevel),
  }));

  const primaryRental = rentalOptions[0];
  const baseRules =
    theme?.allowMega === false
      ? tpl.rulesSummary.filter((r) => !/mega evolu/i.test(r))
      : tpl.rulesSummary;

  const challenge = {
    dateKey: safeKey,
    entryKey: normalizedFormat ? getDailyEntryKey(safeKey, normalizedFormat) : safeKey,
    seed: matchup.seed,
    challengeId: `daily-${safeKey}-${tpl.templateId}`,
    templateId: tpl.templateId,
    title: tpl.title,
    subtitle: theme ? `${tpl.subtitle} · ${theme.label}` : tpl.subtitle,
    format: tpl.format,
    formatLabel: tpl.formatLabel,
    showdownFormat: tpl.showdownFormat,
    difficulty: tpl.difficulty,
    difficultyLabel: DIFFICULTY_LABELS[tpl.difficulty],
    opponentName: tpl.opponentName,
    opponentTitle: tpl.opponentTitle,
    archetype: theme ? theme.label : tpl.archetype,
    briefing: tpl.briefing,
    rulesSummary: theme ? [theme.hint, ...baseRules] : baseRules,
    themeId: theme ? theme.id : null,
    themeLabel: theme ? theme.label : null,
    maxRankedAttempts: MAX_DAILY_RANKED_ATTEMPTS,
    opponentTeamPaste: matchup.opponentTeamPaste,
    opponentPreview: parseTeamPreviewSummary(matchup.opponentTeamPaste, previewLevel),
    rentalTeamName: primaryRental ? primaryRental.name : tpl.rentalTeamName,
    rentalTeamPaste: primaryRental ? primaryRental.pokePasteText : matchup.rentalTeamPaste,
    rentalPreview: primaryRental
      ? primaryRental.preview
      : parseTeamPreviewSummary(matchup.rentalTeamPaste, previewLevel),
    rentalOptions,
  };

  if (dailyChallengeCache.size > 120) {
    dailyChallengeCache.clear();
  }
  dailyChallengeCache.set(cacheKey, challenge);
  return challenge;
}

export function calculatePvEScore({
  won,
  remainingPokemon = 0,
  turns = 1,
  teamSource = 'rental',
  difficulty = 'advanced',
  streakAfterWin = 1,
}) {
  if (!won) {
    return {
      total: 0,
      baseWinPoints: 0,
      remainingBonus: 0,
      turnEfficiencyBonus: 0,
      ownTeamBonus: 0,
      difficultyBonus: 0,
      streakBonus: 0,
    };
  }

  const baseWinPoints = 1000;
  const clampedRemaining = Math.max(1, Math.min(6, Number(remainingPokemon) || 1));
  const remainingBonus = clampedRemaining * 150;
  const clampedTurns = Math.max(1, Number(turns) || 1);
  const turnEfficiencyBonus = Math.max(0, Math.round(450 - clampedTurns * 18));

  const subtotal = baseWinPoints + remainingBonus + turnEfficiencyBonus;
  const diffMult = DIFFICULTY_MULTIPLIERS[difficulty] || 1.0;
  const difficultyBonus = Math.round(subtotal * (diffMult - 1));
  const ownTeamBonus = teamSource === 'own' ? Math.round(subtotal * 0.15) : 0;
  const streakBonus = Math.min(300, Math.max(0, (Number(streakAfterWin) || 1) - 1) * 30);

  const total = subtotal + difficultyBonus + ownTeamBonus + streakBonus;

  return {
    total,
    baseWinPoints,
    remainingBonus,
    turnEfficiencyBonus,
    ownTeamBonus,
    difficultyBonus,
    streakBonus,
  };
}

export function computeNextStreak(
  { currentStreak = 0, bestStreak = 0, lastDailyWinDate = null },
  todayDateKey
) {
  if (!isValidDateKey(todayDateKey)) {
    return { currentStreak, bestStreak, lastDailyWinDate, incremented: false };
  }

  if (lastDailyWinDate === todayDateKey) {
    return {
      currentStreak: Math.max(1, currentStreak),
      bestStreak: Math.max(bestStreak, Math.max(1, currentStreak)),
      lastDailyWinDate: todayDateKey,
      incremented: false,
    };
  }

  const yesterday = getPreviousDateKey(todayDateKey);
  const nextStreak = lastDailyWinDate === yesterday ? Math.max(0, currentStreak) + 1 : 1;
  const nextBest = Math.max(bestStreak, nextStreak);

  return {
    currentStreak: nextStreak,
    bestStreak: nextBest,
    lastDailyWinDate: todayDateKey,
    incremented: true,
  };
}

export function getEffectiveCurrentStreak(profile, todayDateKey) {
  if (!profile || !profile.lastDailyWinDate) return 0;
  if (profile.lastDailyWinDate === todayDateKey) return profile.currentStreak || 0;
  if (profile.lastDailyWinDate === getPreviousDateKey(todayDateKey)) return profile.currentStreak || 0;
  return 0;
}
