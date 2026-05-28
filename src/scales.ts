export type SceneId = 'galaxy' | 'solar' | 'earth' | 'cell' | 'dna';

export interface Scale {
  id: SceneId;
  name: string;
  meters: string;
  exponent: string;
  caption: string;
  caption_label: string;
  bg: [number, number, number];
}

export const SCALES: Scale[] = [
  {
    id: 'galaxy',
    name: 'GALAXY',
    meters: '10²¹',
    exponent: 'METRES',
    caption:
      'A spiral of 200 billion suns slowly winds through the night. Light from its outer arm has been travelling toward us for one hundred thousand years.',
    caption_label: 'I — MILKY WAY',
    bg: [0.005, 0.008, 0.022],
  },
  {
    id: 'solar',
    name: 'SOLAR SYSTEM',
    meters: '10¹³',
    exponent: 'METRES',
    caption:
      'Eight planets, a star, and the long quiet of the outer system. The line of sight from Neptune back to the Sun is more than four light-hours long.',
    caption_label: 'II — THE SUN AND HER WORLDS',
    bg: [0.01, 0.012, 0.03],
  },
  {
    id: 'earth',
    name: 'EARTH',
    meters: '10⁷',
    exponent: 'METRES',
    caption:
      'A pale blue droplet wrapped in atmosphere. Every living thing you know is here, in a film of water and air thinner than the skin of an apple.',
    caption_label: 'III — A SMALL BLUE WORLD',
    bg: [0.012, 0.025, 0.06],
  },
  {
    id: 'cell',
    name: 'CELL',
    meters: '10⁻⁵',
    exponent: 'METRES',
    caption:
      'Inside the body, an animal cell. Mitochondria burn sugar for energy. The nucleus, at the centre, holds two metres of coiled instructions inside one twentieth of a millimetre.',
    caption_label: 'IV — INSIDE THE LIVING',
    bg: [0.012, 0.02, 0.045],
  },
  {
    id: 'dna',
    name: 'DNA',
    meters: '10⁻⁹',
    exponent: 'METRES',
    caption:
      'The double helix. Two strands twist around one another, joined by four chemical letters. The same alphabet writes every form of life on Earth.',
    caption_label: 'V — THE FOUR-LETTER ALPHABET',
    bg: [0.012, 0.015, 0.04],
  },
];

export function scaleFromProgress(p: number): { index: number; localT: number } {
  const n = SCALES.length;
  const x = Math.max(0, Math.min(0.9999, p));
  const scaled = x * n;
  const index = Math.min(n - 1, Math.floor(scaled));
  const localT = scaled - index;
  return { index, localT };
}
