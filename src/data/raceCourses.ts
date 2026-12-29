export interface RaceCheckpointSpec {
  id: string;
  label: string;
  position: [number, number, number];
  radius: number;
  bonusTimeSec?: number;
  isSectorSplit?: boolean;
  isBonusGate?: boolean;
}

export interface RaceCourseSpec {
  missionId: string;
  courseName: string;
  checkpoints: RaceCheckpointSpec[];
  bonusGates: RaceCheckpointSpec[];
  /** Trigger detour on reaching this 0-based checkpoint index if mission has redirectDestinationId */
  detourAtCheckpointIndex?: number;
  detourCheckpoint?: RaceCheckpointSpec;
  finalStretchRemainingSec: number;
}

export const RACE_COURSES: Record<string, RaceCourseSpec> = {
  m1: {
    missionId: 'm1',
    courseName: 'HQ -> Market Sprint',
    checkpoints: [
      { id: 'm1-cp1', label: 'HQ Exit Gate', position: [12, 0, 46], radius: 11, isSectorSplit: true },
      { id: 'm1-cp2', label: 'Central Boulevard', position: [38, 0, 22], radius: 11 },
      { id: 'm1-cp3', label: 'Market Corner', position: [56, 0, -18], radius: 11, isSectorSplit: true },
      { id: 'm1-cp4', label: 'Bakery Approach', position: [32, 0, -42], radius: 12 },
    ],
    bonusGates: [
      { id: 'm1-bg1', label: '+4s Alley Shortcut', position: [24, 0, 34], radius: 8, bonusTimeSec: 4, isBonusGate: true },
    ],
    finalStretchRemainingSec: 18,
  },
  m2: {
    missionId: 'm2',
    courseName: 'Fragile Glass Circuit',
    checkpoints: [
      { id: 'm2-cp1', label: 'Bakery Turn', position: [32, 0, -32], radius: 11, isSectorSplit: true },
      { id: 'm2-cp2', label: 'North Ring', position: [-18, 0, -64], radius: 11 },
      { id: 'm2-cp3', label: 'Town Square', position: [-68, 0, -24], radius: 11, isSectorSplit: true },
      { id: 'm2-cp4', label: 'Glassworks Lane', position: [-88, 0, 24], radius: 12 },
    ],
    bonusGates: [
      { id: 'm2-bg1', label: '+5s Smooth Apex', position: [-42, 0, -48], radius: 8, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 20,
  },
  m3: {
    missionId: 'm3',
    courseName: 'Wrong Address Detour',
    checkpoints: [
      { id: 'm3-cp1', label: 'Depot Straight', position: [28, 0, 12], radius: 11, isSectorSplit: true },
      { id: 'm3-cp2', label: 'East Market', position: [74, 0, -12], radius: 11 },
      { id: 'm3-cp3', label: 'North Junction', position: [44, 0, -68], radius: 11, isSectorSplit: true },
    ],
    bonusGates: [
      { id: 'm3-bg1', label: '+5s Courier Boost', position: [56, 0, -38], radius: 8, bonusTimeSec: 5, isBonusGate: true },
    ],
    detourAtCheckpointIndex: 2,
    detourCheckpoint: {
      id: 'm3-detour',
      label: 'Wrong Address Reroute',
      position: [-36, 0, -78],
      radius: 12,
      bonusTimeSec: 6,
    },
    finalStretchRemainingSec: 22,
  },
  m4: {
    missionId: 'm4',
    courseName: 'Heavy Iron Haul',
    checkpoints: [
      { id: 'm4-cp1', label: 'South Loop', position: [-28, 0, 62], radius: 11, isSectorSplit: true },
      { id: 'm4-cp2', label: 'Harbor Bridge', position: [42, 0, 78], radius: 11 },
      { id: 'm4-cp3', label: 'Docks Gate', position: [96, 0, 68], radius: 11, isSectorSplit: true },
      { id: 'm4-cp4', label: 'Pier Crane', position: [112, 0, 22], radius: 12 },
    ],
    bonusGates: [
      { id: 'm4-bg1', label: '+5s Dockside Cut', position: [72, 0, 76], radius: 8, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 22,
  },
  m5: {
    missionId: 'm5',
    courseName: 'Hillside Switchback Dash',
    checkpoints: [
      { id: 'm5-cp1', label: 'Foothill Entry', position: [-42, 0, -48], radius: 11, isSectorSplit: true },
      { id: 'm5-cp2', label: 'Switchback Alpha', position: [-18, 0, -96], radius: 11 },
      { id: 'm5-cp3', label: 'Ridge Hairpin', position: [34, 0, -112], radius: 11, isSectorSplit: true },
      { id: 'm5-cp4', label: 'Summit Descent', position: [82, 0, -74], radius: 12 },
    ],
    bonusGates: [
      { id: 'm5-bg1', label: '+6s Hairpin Clip', position: [8, 0, -108], radius: 8, bonusTimeSec: 6, isBonusGate: true },
    ],
    finalStretchRemainingSec: 22,
  },
  m6: {
    missionId: 'm6',
    courseName: 'Oversized Timber Run',
    checkpoints: [
      { id: 'm6-cp1', label: 'Lumber Yard', position: [-78, 0, -14], radius: 11, isSectorSplit: true },
      { id: 'm6-cp2', label: 'West Avenue', position: [-96, 0, 46], radius: 11 },
      { id: 'm6-cp3', label: 'South Causeway', position: [-24, 0, 88], radius: 11, isSectorSplit: true },
      { id: 'm6-cp4', label: 'Market Arch', position: [52, 0, 48], radius: 12 },
    ],
    bonusGates: [
      { id: 'm6-bg1', label: '+5s Wide Apex', position: [-62, 0, 74], radius: 8, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 22,
  },
  m7: {
    missionId: 'm7',
    courseName: 'Mystery Crate Time Attack',
    checkpoints: [
      { id: 'm7-cp1', label: 'Docks Launch', position: [92, 0, 46], radius: 11, isSectorSplit: true },
      { id: 'm7-cp2', label: 'East Highway', position: [96, 0, -36], radius: 11 },
      { id: 'm7-cp3', label: 'Hillside Sweep', position: [24, 0, -102], radius: 11, isSectorSplit: true },
      { id: 'm7-cp4', label: 'West Return', position: [-82, 0, -42], radius: 12 },
    ],
    bonusGates: [
      { id: 'm7-bg1', label: '+6s Mystery Boost', position: [62, 0, -76], radius: 8, bonusTimeSec: 6, isBonusGate: true },
    ],
    finalStretchRemainingSec: 25,
  },
  m8: {
    missionId: 'm8',
    courseName: 'Grand Oopsville Finale',
    checkpoints: [
      { id: 'm8-cp1', label: 'HQ Launch', position: [14, 0, 52], radius: 11, isSectorSplit: true },
      { id: 'm8-cp2', label: 'Docks Chicane', position: [96, 0, 58], radius: 11 },
      { id: 'm8-cp3', label: 'Hillside Climb', position: [38, 0, -104], radius: 11, isSectorSplit: true },
      { id: 'm8-cp4', label: 'West Boulevard', position: [-96, 0, -18], radius: 11 },
      { id: 'm8-cp5', label: 'Final Straight', position: [-42, 0, 62], radius: 12, isSectorSplit: true },
    ],
    bonusGates: [
      { id: 'm8-bg1', label: '+5s Dock Apex', position: [84, 0, 12], radius: 8, bonusTimeSec: 5, isBonusGate: true },
      { id: 'm8-bg2', label: '+5s Ridge Cut', position: [-28, 0, -88], radius: 8, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 25,
  },
  m9: {
    missionId: 'm9',
    courseName: 'Lakeside Scenic Curve',
    checkpoints: [
      { id: 'm9-cp1', label: 'South Loop Entry', position: [120, 0, 140], radius: 12, isSectorSplit: true },
      { id: 'm9-cp2', label: 'Lakeside Apex', position: [198, 0, 168], radius: 13 },
      { id: 'm9-cp3', label: 'Harbor Sweeper', position: [168, 0, 212], radius: 13, isSectorSplit: true },
      { id: 'm9-cp4', label: 'North Return', position: [112, 0, 198], radius: 13 },
    ],
    bonusGates: [
      { id: 'm9-bg1', label: '+5s Lakefront Apex', position: [164, 0, 140], radius: 9, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 22,
  },
  m10: {
    missionId: 'm10',
    courseName: 'Mountain Switchback Pass',
    checkpoints: [
      { id: 'm10-cp1', label: 'Mountain Base', position: [-164, 0, -24], radius: 13, isSectorSplit: true },
      { id: 'm10-cp2', label: 'West Hairpin', position: [-226, 3.8, -58], radius: 14 },
      { id: 'm10-cp3', label: 'Mid-Ridge Bend', position: [-176, 7.6, -112], radius: 14, isSectorSplit: true },
      { id: 'm10-cp4', label: 'Summit Curve', position: [-232, 11.2, -166], radius: 14 },
    ],
    bonusGates: [
      { id: 'm10-bg1', label: '+6s Summit Boost', position: [-184, 13.5, -206], radius: 10, bonusTimeSec: 6, isBonusGate: true },
    ],
    finalStretchRemainingSec: 25,
  },
  m11: {
    missionId: 'm11',
    courseName: 'East Valley Bypass',
    checkpoints: [
      { id: 'm11-cp1', label: 'East Straight', position: [164, 0, 0], radius: 12, isSectorSplit: true },
      { id: 'm11-cp2', label: 'Valley Sweeper', position: [226, 0, -38], radius: 13 },
      { id: 'm11-cp3', label: 'North Ridge Turn', position: [218, 0, -116], radius: 13, isSectorSplit: true },
      { id: 'm11-cp4', label: 'North Ring', position: [64, 0, -148], radius: 12 },
    ],
    bonusGates: [
      { id: 'm11-bg1', label: '+5s Valley Apex', position: [164, 0, -148], radius: 9, bonusTimeSec: 5, isBonusGate: true },
    ],
    finalStretchRemainingSec: 22,
  },
  m12: {
    missionId: 'm12',
    courseName: 'Grand Oopsville Championship',
    checkpoints: [
      { id: 'm12-cp1', label: 'South Causeway', position: [96, 0, 140], radius: 13, isSectorSplit: true },
      { id: 'm12-cp2', label: 'Lakeside Bend', position: [198, 0, 168], radius: 13 },
      { id: 'm12-cp3', label: 'East Valley Bypass', position: [226, 0, -38], radius: 13, isSectorSplit: true },
      { id: 'm12-cp4', label: 'North Loop', position: [0, 0, -148], radius: 13 },
      { id: 'm12-cp5', label: 'Mountain Ascent', position: [-226, 3.8, -58], radius: 14, isSectorSplit: true },
      { id: 'm12-cp6', label: 'Summit Hairpin', position: [-232, 11.2, -166], radius: 14 },
    ],
    bonusGates: [
      { id: 'm12-bg1', label: '+6s Valley Boost', position: [218, 0, -116], radius: 9, bonusTimeSec: 6, isBonusGate: true },
      { id: 'm12-bg2', label: '+6s Ridge Boost', position: [-176, 7.6, -112], radius: 9, bonusTimeSec: 6, isBonusGate: true },
    ],
    finalStretchRemainingSec: 30,
  },
};

export function getRaceCourseForMission(missionId: string): RaceCourseSpec {
  return RACE_COURSES[missionId] ?? RACE_COURSES.m1!;
}
