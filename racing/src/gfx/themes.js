/**
 * The mood of each place. sky: [exposure, turn, saturation, horizon haze]; sun: direction by compass turn and height.
 * fog: colour and density; fogSun: glow towards the sun; amb: extra light from all around.
 */
export const THEMES = {
  port: {
    sky: [0.085, 0.1, 0.6, 9], skyTint: [0.5, 0.72, 1.15], horizon: [0.16, 0.085, 0.035], stars: 0,
    sun: null, amb: [0.036, 0.046, 0.066], ground: [0.02, 0.016, 0.012],
    fog: [0.040, 0.040, 0.046], fogSun: [0, 0, 0, 8], density: 0.0022, fogY: [0, 0.018],
    wet: 1, rain: 1, grid: 2.3, head: 1.3, halo: [6.5, 0.9],
    look: { uExp: 1.6, bloom: 0.34, uSat: 1.05, uCon: 0.28, uVig: 0.42, uLift: [0.004, 0.008, 0.014], uGain: [1.0, 1.0, 1.03] },
  },
  city: {
    sky: [0.24, 0.32, 1.25, 8], skyTint: [0.80, 0.74, 1.2], horizon: [0.24, 0.08, 0.11], stars: 0,
    sun: null, amb: [0.050, 0.046, 0.080], ground: [0.05, 0.035, 0.045],
    fog: [0.040, 0.028, 0.050], fogSun: [0.05, 0.018, 0.02, 5], density: 0.0019, fogY: [0, 0.014], sunFake: [0.9, 0.06],
    wet: 0.95, rain: 0, grid: 2.2, head: 1.2, halo: [4.2, 0.55],
    look: { uExp: 1.5, bloom: 0.32, uSat: 1.14, uCon: 0.3, uVig: 0.38, uLift: [0.006, 0.002, 0.014], uGain: [1.03, 0.98, 1.05] },
  },
  canyon: {
    sky: [1.15, 0.0, 1.15, 7], skyTint: [1.08, 0.98, 0.92], horizon: [0.12, 0.06, 0.02], stars: 0,
    sun: { turn: 2.25, height: 15, color: [9.2, 5.7, 3.1] }, amb: [0.05, 0.03, 0.02], ground: [0.30, 0.17, 0.09],
    fog: [0.50, 0.40, 0.33], fogSun: [0.95, 0.50, 0.20, 7], density: 0.00062, fogY: [0, 0.008],
    wet: 0, rain: 0, grid: 0.3, head: 0.25,
    look: { uExp: 0.68, bloom: 0.11, uSat: 1.08, uCon: 0.3, uVig: 0.3, uLift: [0.008, 0.003, 0.0], uGain: [1.05, 1.0, 0.93] },
  },
  coast: {
    sky: [0.85, 0.0, 1.3, 8], skyTint: [0.94, 1.0, 1.1], horizon: [0.14, 0.08, 0.05], stars: 0,
    sun: { turn: -1.05, height: 20, color: [8.4, 6.4, 4.4] }, amb: [0.03, 0.04, 0.05], ground: [0.13, 0.14, 0.09],
    fog: [0.36, 0.47, 0.60], fogSun: [0.62, 0.38, 0.20, 7], density: 0.0009, fogY: [0, 0.012],
    wet: 0.18, rain: 0, grid: 0.3, head: 0.25,
    look: { uExp: 0.60, bloom: 0.11, uSat: 1.14, uCon: 0.34, uVig: 0.3, uLift: [0.0, 0.004, 0.01], uGain: [1.02, 1.0, 0.98] },
  },
  garage: {
    sky: [0.5, 0.0, 0.4, 0], skyTint: [0.9, 0.95, 1.1], horizon: [0, 0, 0], stars: 0,
    sun: null, amb: [0.03, 0.035, 0.045], ground: [0.02, 0.02, 0.022],
    fog: [0.01, 0.011, 0.014], fogSun: [0, 0, 0, 8], density: 0.006, fogY: [0, 0.0],
    wet: 0.8, rain: 0, grid: 1, head: 0.6,
    look: { uExp: 1.15, bloom: 0.15, uSat: 1.05, uCon: 0.3, uVig: 0.45, uLift: [0.0, 0.003, 0.006], uGain: [1, 1, 1] },
  },
};
export const SUN_U = { canyon: [0.5996, 7.6], coast: [0.6152, 17.6] };
