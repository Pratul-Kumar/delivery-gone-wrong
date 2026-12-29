import type { PackageTypeId } from './packages';

export type MissionDifficulty = 'Easy' | 'Medium' | 'Hard' | 'Chaos';

export interface MissionDef {
  id: string;
  number: number;
  title: string;
  description: string;
  pickupId: string;
  destinationId: string;
  redirectDestinationId?: string;
  packageType: PackageTypeId;
  timeLimitSec: number;
  rewardCoins: number;
  difficulty: MissionDifficulty;
  specialConditionText: string;
  minHpPercent?: number;
  maxMajorImpacts?: number;
  customerPersonality: 'friendly' | 'impatient' | 'confused' | 'angry' | 'dramatic';
}

export const MISSIONS: MissionDef[] = [
  {
    id: 'm1',
    number: 1,
    title: 'The First Job',
    description:
      'Pick up the box at HQ Loading Dock, load it in your van, and deliver it to House #12.',
    pickupId: 'pickup-hq',
    destinationId: 'dest-house-12',
    packageType: 'cardboard',
    timeLimitSec: 150,
    rewardCoins: 150,
    difficulty: 'Easy',
    specialConditionText: 'Deliver intact for maximum bonus',
    customerPersonality: 'friendly',
  },
  {
    id: 'm2',
    number: 2,
    title: 'Handle With Care',
    description:
      'Tech Shop needs delicate glassware hauled up Hillside Road to Villa #16. No curb launches!',
    pickupId: 'pickup-tech',
    destinationId: 'dest-house-16',
    packageType: 'fragile',
    timeLimitSec: 180,
    rewardCoins: 240,
    difficulty: 'Medium',
    specialConditionText: 'Keep condition >= 75%',
    minHpPercent: 75,
    customerPersonality: 'dramatic',
  },
  {
    id: 'm3',
    number: 3,
    title: 'The Giant Box',
    description:
      'An oversized flatpack sofa awaits at HQ. Mind the doorway and watch your corners!',
    pickupId: 'pickup-hq',
    destinationId: 'dest-house-14',
    packageType: 'oversized',
    timeLimitSec: 165,
    rewardCoins: 260,
    difficulty: 'Medium',
    specialConditionText: 'Avoid >= 2 major crashes',
    maxMajorImpacts: 1,
    customerPersonality: 'impatient',
  },
  {
    id: 'm4',
    number: 4,
    title: 'Wrong Address',
    description:
      'Deliver a parcel from the Bakery to House #11. Surely the customer actually lives there...',
    pickupId: 'pickup-bakery',
    destinationId: 'dest-house-11',
    redirectDestinationId: 'dest-park',
    packageType: 'cardboard',
    timeLimitSec: 190,
    rewardCoins: 280,
    difficulty: 'Medium',
    specialConditionText: 'Follow address updates cleanly',
    customerPersonality: 'confused',
  },
  {
    id: 'm5',
    number: 5,
    title: 'The Speed Run',
    description:
      'Construction crew urgently sent iron parts to Bean Spill Cafe. 90 seconds on the clock!',
    pickupId: 'pickup-construction',
    destinationId: 'dest-cafe',
    packageType: 'heavy',
    timeLimitSec: 90,
    rewardCoins: 320,
    difficulty: 'Hard',
    specialConditionText: 'Finish with > 20s remaining',
    customerPersonality: 'impatient',
  },
  {
    id: 'm6',
    number: 6,
    title: 'The Secret Package',
    description:
      'This suspicious crate keeps rattling by itself. Keep it over 60% HP on the way to House #15.',
    pickupId: 'pickup-hq',
    destinationId: 'dest-house-15',
    packageType: 'mystery',
    timeLimitSec: 165,
    rewardCoins: 350,
    difficulty: 'Hard',
    specialConditionText: 'Keep condition >= 60%',
    minHpPercent: 60,
    customerPersonality: 'confused',
  },
  {
    id: 'm7',
    number: 7,
    title: 'Food Emergency',
    description:
      'A three-tier birthday cake must reach House #13 upright! Sharp turns will wreck the frosting.',
    pickupId: 'pickup-bakery',
    destinationId: 'dest-house-13',
    packageType: 'food',
    timeLimitSec: 140,
    rewardCoins: 340,
    difficulty: 'Hard',
    specialConditionText: 'Keep cake condition >= 55%',
    minHpPercent: 55,
    customerPersonality: 'dramatic',
  },
  {
    id: 'm8',
    number: 8,
    title: 'The Impossible Delivery',
    description:
      'Fragile glass from Construction Zone all the way up to Hillside Villa #16. Good luck, rookie.',
    pickupId: 'pickup-construction',
    destinationId: 'dest-house-16',
    packageType: 'fragile',
    timeLimitSec: 155,
    rewardCoins: 500,
    difficulty: 'Chaos',
    specialConditionText: 'Keep condition >= 50%',
    minHpPercent: 50,
    customerPersonality: 'angry',
  },
  {
    id: 'm9',
    number: 9,
    title: 'Lakeside Curve Sprint',
    description:
      'Carve the sweeping Lakeside Scenic Curve and deliver fresh groceries before the timer expires!',
    pickupId: 'pickup-bakery',
    destinationId: 'dest-house-15',
    packageType: 'food',
    timeLimitSec: 135,
    rewardCoins: 420,
    difficulty: 'Hard',
    specialConditionText: 'Keep condition >= 65%',
    minHpPercent: 65,
    customerPersonality: 'friendly',
  },
  {
    id: 'm10',
    number: 10,
    title: 'Mountain Switchback Express',
    description:
      'Climb the elevated Mountain S-Curve up to Hillside Villa #16 without dropping your heavy crate!',
    pickupId: 'pickup-hq',
    destinationId: 'dest-house-16',
    packageType: 'heavy',
    timeLimitSec: 150,
    rewardCoins: 520,
    difficulty: 'Chaos',
    specialConditionText: 'Conquer the mountain S-curve',
    customerPersonality: 'impatient',
  },
  {
    id: 'm11',
    number: 11,
    title: 'East Valley Sweeper',
    description:
      'Blast through the high-speed East Valley curved bypass with fragile glassware strapped in the bed.',
    pickupId: 'pickup-construction',
    destinationId: 'dest-house-13',
    packageType: 'fragile',
    timeLimitSec: 145,
    rewardCoins: 560,
    difficulty: 'Chaos',
    specialConditionText: 'No major wall impacts',
    customerPersonality: 'dramatic',
  },
  {
    id: 'm12',
    number: 12,
    title: 'Grand Oopsville Championship',
    description:
      'The ultimate time-attack endurance run across every curve, mountain pass, and district in Oopsville!',
    pickupId: 'pickup-hq',
    destinationId: 'dest-house-16',
    packageType: 'mystery',
    timeLimitSec: 195,
    rewardCoins: 800,
    difficulty: 'Chaos',
    specialConditionText: 'Keep condition >= 50%',
    minHpPercent: 50,
    customerPersonality: 'angry',
  },
];

export function getMissionById(id: string): MissionDef | undefined {
  return MISSIONS.find((m) => m.id === id);
}
