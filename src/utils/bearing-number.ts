import { normalize, osa } from './sku-search';

export type SealKind = 'open' | 'rubber' | 'steel';

export interface Bearing {
  base: string;
  bore: number;
  outer: number;
  width: number;
  seal: SealKind;
  sealSides: 0 | 1 | 2;
  sealCode: string;
  clearance: string;
  designation: string;
}

export interface Resolved {
  status: 'exact' | 'same' | 'closest' | 'partial' | 'unknown';
  bearing: Bearing | null;
}

/** ISO 15 boundary dimensions in mm: bore, outside diameter, width. */
const DIMENSIONS: Record<string, readonly [number, number, number]> = {
  '6000': [10, 26, 8],
  '6001': [12, 28, 8],
  '6002': [15, 32, 9],
  '6003': [17, 35, 10],
  '6004': [20, 42, 12],
  '6005': [25, 47, 12],
  '6006': [30, 55, 13],
  '6007': [35, 62, 14],
  '6008': [40, 68, 15],
  '6009': [45, 75, 16],
  '6010': [50, 80, 16],
  '6200': [10, 30, 9],
  '6201': [12, 32, 10],
  '6202': [15, 35, 11],
  '6203': [17, 40, 12],
  '6204': [20, 47, 14],
  '6205': [25, 52, 15],
  '6206': [30, 62, 16],
  '6207': [35, 72, 17],
  '6208': [40, 80, 18],
  '6209': [45, 85, 19],
  '6210': [50, 90, 20],
  '6300': [10, 35, 11],
  '6301': [12, 37, 12],
  '6302': [15, 42, 13],
  '6303': [17, 47, 14],
  '6304': [20, 52, 15],
  '6305': [25, 62, 17],
  '6306': [30, 72, 19],
  '6307': [35, 80, 21],
  '6308': [40, 90, 23],
  '6309': [45, 100, 25],
  '6310': [50, 110, 27],
};

const SEALS: readonly [string, SealKind, 1 | 2, string][] = [
  ['2rs1', 'rubber', 2, '2RS'],
  ['2rsh', 'rubber', 2, '2RS'],
  ['2rs', 'rubber', 2, '2RS'],
  ['rs', 'rubber', 1, 'RS'],
  ['zz', 'steel', 2, 'ZZ'],
  ['2z', 'steel', 2, 'ZZ'],
  ['z', 'steel', 1, 'Z'],
];

const sameDigits = (a: string, b: string): boolean =>
  [...a].sort().join('') === [...b].sort().join('');

/** One edit away, preferring swapped digits over a wrong digit. */
function closestBase(typed: string): string | null {
  const near = Object.keys(DIMENSIONS).filter((base) => osa(typed, base) === 1);
  return near.find((base) => sameDigits(base, typed)) ?? near[0] ?? null;
}

export function resolveBearing(raw: string): Resolved {
  const clean = normalize(raw);
  const digits = /^\d{4}/.exec(clean)?.[0];
  if (!digits) {
    const status = /^\d{0,3}$/.test(clean) ? 'partial' : 'unknown';
    return { status, bearing: null };
  }

  const base = DIMENSIONS[digits] ? digits : closestBase(digits);
  const size = base ? DIMENSIONS[base] : undefined;
  if (!base || !size) return { status: 'unknown', bearing: null };

  let rest = clean.slice(4);
  let seal: SealKind = 'open';
  let sealSides: 0 | 1 | 2 = 0;
  let sealCode = '';
  let clearance = '';
  const found = SEALS.find(([code]) => rest.startsWith(code));
  if (found) {
    [, seal, sealSides, sealCode] = found;
    rest = rest.slice(found[0].length);
  }
  const fit = /^c[2-5]/.exec(rest);
  if (fit) clearance = fit[0].toUpperCase();

  const designation = base + (sealCode && `-${sealCode}`) + (clearance && `/${clearance}`);
  const status =
    base !== digits ? 'closest' : raw.trim().toUpperCase() === designation ? 'exact' : 'same';

  return {
    status,
    bearing: {
      base,
      bore: size[0],
      outer: size[1],
      width: size[2],
      seal,
      sealSides,
      sealCode,
      clearance,
      designation,
    },
  };
}

export type PartName = 'outer' | 'inner' | 'seal' | 'balls';

export interface Reading {
  part: PartName;
  code: string;
  meaning: string;
}

const SERIES: Record<string, string> = {
  '60': 'Extra light series, the thinnest rings of the three',
  '62': 'Light series, which sets how thick the rings are',
  '63': 'Medium series, thicker rings and bigger balls',
};

const FITS: Record<string, string> = {
  '': 'Normal clearance around the balls',
  C2: 'Tighter than normal around the balls',
  C3: 'Looser than normal, for parts that run hot',
  C4: 'Looser than C3',
  C5: 'Looser than C4',
};

/** What each piece of the number says, in the order it is written. */
export function readBearing(b: Bearing): Reading[] {
  const series = b.base.slice(0, 2);
  const sides = b.sealSides === 1 ? 'one side' : 'both sides';
  const material = b.seal === 'rubber' ? 'Rubber seal' : 'Steel shield';
  return [
    { part: 'outer', code: series, meaning: SERIES[series] ?? '' },
    { part: 'inner', code: b.base.slice(2), meaning: `Fits a ${b.bore} mm shaft` },
    {
      part: 'seal',
      code: b.sealCode || 'open',
      meaning: b.sealCode ? `${material} on ${sides}` : 'No seals, so the balls are exposed',
    },
    { part: 'balls', code: b.clearance || 'no suffix', meaning: FITS[b.clearance] ?? '' },
  ];
}
