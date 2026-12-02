// Core constants, tuning tables, and wave escalation definitions for STORMVANE.

export const ARENA = Object.freeze({
  width: 1200,
  height: 750,
  hudHeight: 74,
  margin: 34,
});

export const PLAYER_CONFIG = Object.freeze({
  maxSpeed: 420,
  acceleration: 2900,
  baseDrag: 6.4,
  dashSpeed: 980,
  dashDuration: 0.17,
  dashCooldown: 1.05,
  hitRadius: 12,
  visualRadius: 24,
  grazeRadius: 68,
  maxLives: 3,
  maxLivesCap: 5,
  invulnDuration: 1.75,
  hitStopDuration: 0.085,
});

export const SCORING_CONFIG = Object.freeze({
  beaconBase: 250,
  riskBeaconBonus: 225,
  grazePoints: 75,
  shatterPoints: 260,
  waveClearBase: 600,
  chainDuration: 5.5,
  maxMultiplier: 8,
  extraLifeThresholds: [15000, 40000, 80000],
  storageKey: 'stormvane_highscore_v1',
});

export const BEACON_CONFIG = Object.freeze({
  radius: 18,
  pickupRadius: 34,
  baseLifetime: 11.5,
  minLifetime: 7.5,
  riskProximity: 145,
});

export const WAVE_SCHEDULE = Object.freeze([
  {
    wave: 1,
    weatherId: 'CLEAR_GALE',
    beaconsGoal: 5,
    maxObstacles: 6,
    spawnInterval: 1.45,
    speedScale: 1.0,
    subtitle: 'Sunburst Crosswinds · Mines & Turbines',
  },
  {
    wave: 2,
    weatherId: 'MONSOON',
    beaconsGoal: 6,
    maxObstacles: 8,
    spawnInterval: 1.15,
    speedScale: 1.12,
    subtitle: 'Driving Rain · Telegraphed Lightning & Gusts',
  },
  {
    wave: 3,
    weatherId: 'BLIZZARD',
    beaconsGoal: 7,
    maxObstacles: 9,
    spawnInterval: 1.02,
    speedScale: 1.2,
    subtitle: 'Ice-Shear Drift · Shatterable Hailstones',
  },
  {
    wave: 4,
    weatherId: 'SANDSTORM',
    beaconsGoal: 8,
    maxObstacles: 10,
    spawnInterval: 0.94,
    speedScale: 1.28,
    subtitle: 'Amber Squall · Dust Vortices & Barrier Gates',
  },
]);

export function getWaveDefinition(waveNumber) {
  if (waveNumber <= WAVE_SCHEDULE.length) {
    return WAVE_SCHEDULE[waveNumber - 1];
  }
  const extra = waveNumber - WAVE_SCHEDULE.length;
  return {
    wave: waveNumber,
    weatherId: 'SUPERCELL',
    beaconsGoal: 8 + Math.min(extra, 6),
    maxObstacles: Math.min(11 + extra, 16),
    spawnInterval: Math.max(0.62, 0.9 - extra * 0.06),
    speedScale: 1.32 + extra * 0.08,
    subtitle: 'Shifting Supercell · Combined Storm Hazards',
  };
}
