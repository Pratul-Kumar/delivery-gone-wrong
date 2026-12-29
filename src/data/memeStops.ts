export type MemeStopType = 'tea_break' | 'khaini_break' | 'petrol_stop' | 'pothole_patch';

export type MemeAudioSlotId =
  | MemeStopType
  | 'final_stretch'
  | 'finish'
  | 'dnf';

export interface MemeAudioSlot {
  id: MemeAudioSlotId;
  /** Relative path resolved against Vite base (e.g. ./audio/tea_break.mp3 -> /delivery-gone-wrong/audio/tea_break.mp3) */
  relativePath: string;
  label: string;
  fallbackType: 'synth';
  defaultVolume: number;
}

export const MEME_AUDIO_SLOTS: Record<MemeAudioSlotId, MemeAudioSlot> = {
  tea_break: {
    id: 'tea_break',
    relativePath: './audio/tea_break.mp3',
    label: 'Chai Break Stall',
    fallbackType: 'synth',
    defaultVolume: 0.75,
  },
  khaini_break: {
    id: 'khaini_break',
    relativePath: './audio/khaini_break.mp3',
    label: 'Khaini Break Stop',
    fallbackType: 'synth',
    defaultVolume: 0.75,
  },
  petrol_stop: {
    id: 'petrol_stop',
    relativePath: './audio/petrol_stop.mp3',
    label: 'Fuel / Petrol Pump',
    fallbackType: 'synth',
    defaultVolume: 0.75,
  },
  pothole_patch: {
    id: 'pothole_patch',
    relativePath: './audio/pothole_patch.mp3',
    label: 'Tarred Pothole Patch',
    fallbackType: 'synth',
    defaultVolume: 0.8,
  },
  final_stretch: {
    id: 'final_stretch',
    relativePath: './audio/final_stretch.mp3',
    label: 'Final Stretch Rush',
    fallbackType: 'synth',
    defaultVolume: 0.85,
  },
  finish: {
    id: 'finish',
    relativePath: './audio/finish.mp3',
    label: 'Race Finish',
    fallbackType: 'synth',
    defaultVolume: 0.85,
  },
  dnf: {
    id: 'dnf',
    relativePath: './audio/dnf.mp3',
    label: 'DNF / Time Up',
    fallbackType: 'synth',
    defaultVolume: 0.85,
  },
};

export interface MemeStopSpec {
  id: string;
  type: MemeStopType;
  label: string;
  bannerText: string;
  position: [number, number, number];
  radius: number;
  speedMultiplier: number;
  durationSec: number;
  cargoBounce: number;
  boostBonus: number;
  timeBonusSec: number;
  color: string;
}

export const MEME_STOPS: MemeStopSpec[] = [
  {
    id: 'meme-chai-1',
    type: 'tea_break',
    label: 'Chai Tapri',
    bannerText: 'CHAI BREAK! Driver slowed for cutting chai (-35% speed)',
    position: [-56, 0, 14],
    radius: 5.5,
    speedMultiplier: 0.62,
    durationSec: 2.2,
    cargoBounce: 4,
    boostBonus: 18,
    timeBonusSec: 0,
    color: '#d97706',
  },
  {
    id: 'meme-khaini-1',
    type: 'khaini_break',
    label: 'Khaini Corner',
    bannerText: 'KHAINI BREAK! Brief wobble + steering tug!',
    position: [42, 0, -44],
    radius: 5.2,
    speedMultiplier: 0.68,
    durationSec: 2.0,
    cargoBounce: 6,
    boostBonus: 15,
    timeBonusSec: 0,
    color: '#65a30d',
  },
  {
    id: 'meme-petrol-1',
    type: 'petrol_stop',
    label: 'Oops Petrol Pump',
    bannerText: 'PETROL STOP! Nitro refuel +35% boost & +3s!',
    position: [78, 0, 28],
    radius: 6.0,
    speedMultiplier: 0.82,
    durationSec: 1.4,
    cargoBounce: 2,
    boostBonus: 35,
    timeBonusSec: 3,
    color: '#dc2626',
  },
  {
    id: 'meme-pothole-1',
    type: 'pothole_patch',
    label: 'Fresh Tar Patch',
    bannerText: 'POTHOLE PATCH! Suspension thud!',
    position: [-74, 0, -28],
    radius: 5.0,
    speedMultiplier: 0.72,
    durationSec: 1.3,
    cargoBounce: 11,
    boostBonus: 8,
    timeBonusSec: 0,
    color: '#1e293b',
  },
  {
    id: 'meme-chai-2',
    type: 'tea_break',
    label: 'Hillside Chai Stall',
    bannerText: 'CHAI BREAK! Hot masala chai pit stop!',
    position: [12, 0, -108],
    radius: 5.5,
    speedMultiplier: 0.65,
    durationSec: 2.0,
    cargoBounce: 4,
    boostBonus: 20,
    timeBonusSec: 0,
    color: '#d97706',
  },
  {
    id: 'meme-pothole-2',
    type: 'pothole_patch',
    label: 'Docks Tar Seam',
    bannerText: 'POTHOLE PATCH! Watch the cargo!',
    position: [108, 0, 86],
    radius: 5.2,
    speedMultiplier: 0.7,
    durationSec: 1.3,
    cargoBounce: 12,
    boostBonus: 10,
    timeBonusSec: 0,
    color: '#1e293b',
  },
  {
    id: 'meme-petrol-2',
    type: 'petrol_stop',
    label: 'Highway Fuel Bay',
    bannerText: 'PETROL STOP! Full tank boost +40%!',
    position: [-102, 0, 74],
    radius: 6.0,
    speedMultiplier: 0.85,
    durationSec: 1.3,
    cargoBounce: 2,
    boostBonus: 40,
    timeBonusSec: 3,
    color: '#dc2626',
  },
];

export function resolveMemeAudioUrl(slotId: MemeAudioSlotId): string {
  const slot = MEME_AUDIO_SLOTS[slotId];
  return slot.relativePath;
}
