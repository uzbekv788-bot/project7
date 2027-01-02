/**
 * The mood of each place. sky: [exposure, turn, saturation, horizon haze]; sun: direction by compass turn and height.
 * fog: colour and density; fogSun: glow towards the sun; amb: extra light from all around.
 */
export const THEMES = {
  port: {
    sky: [0.045, 0.1, 0.5, 9], skyTint: [0.55, 0.72, 1.1], horizon: [0.075, 0.045, 0.022], stars: 0,
    sun: null, amb: [0.022, 0.028, 0.040], ground: [0.02, 0.016, 0.012],
    fog: [0.018, 0.021, 0.028], fogSun: [0, 0, 0, 8], density: 0.0026, fogY: [0, 0.018],
    wet: 1, rain: 1, grid: 1, head: 1,
    look: { uExp: 1.55, bloom: 0.20, uSat: 1.05, uCon: 0.28, uVig: 0.42, uLift: [0.004, 0.008, 0.014], uGain: [1.0, 1.0, 1.03] },
  },
  city: {
    sky: [0.17, 0.32, 1.25, 8], skyTint: [0.82, 0.72, 1.18], horizon: [0.16, 0.06, 0.09], stars: 0,
    sun: null, amb: [0.030, 0.026, 0.048], ground: [0.022, 0.016, 0.02],
    fog: [0.040, 0.028, 0.050], fogSun: [0.05, 0.018, 0.02, 5], density: 0.0019, fogY: [0, 0.014], sunFake: [0.9, 0.06],
    wet: 0.92, rain: 0, grid: 1, head: 1,
    look: { uExp: 1.5, bloom: 0.19, uSat: 1.14, uCon: 0.3, uVig: 0.38, uLift: [0.006, 0.002, 0.014], uGain: [1.03, 0.98, 1.05] },
  },
  canyon: {
    sky: [1.15, 0.0, 1.15, 7], skyTint: [1.08, 0.98, 0.92], horizon: [0.12, 0.06, 0.02], stars: 0,
    sun: { turn: 2.25, height: 15, color: [9.2, 5.7, 3.1] }, amb: [0.05, 0.03, 0.02], ground: [0.30, 0.17, 0.09],
    fog: [0.50, 0.40, 0.33], fogSun: [0.95, 0.50, 0.20, 7], density: 0.00062, fogY: [0, 0.008],
    wet: 0, rain: 0, grid: 0.3, head: 0.25,
    look: { uExp: 0.72, bloom: 0.09, uSat: 1.1, uCon: 0.3, uVig: 0.3, uLift: [0.008, 0.003, 0.0], uGain: [1.05, 1.0, 0.93] },
  },
  coast: {
    sky: [1.15, 0.0, 1.15, 8], skyTint: [1.0, 1.0, 1.04], horizon: [0.14, 0.08, 0.05], stars: 0,
    sun: { turn: -1.05, height: 20, color: [8.4, 6.4, 4.4] }, amb: [0.03, 0.04, 0.05], ground: [0.13, 0.14, 0.09],
    fog: [0.44, 0.54, 0.64], fogSun: [0.75, 0.48, 0.28, 7], density: 0.00075, fogY: [0, 0.012],
    wet: 0.18, rain: 0, grid: 0.3, head: 0.25,
    look: { uExp: 0.74, bloom: 0.09, uSat: 1.1, uCon: 0.26, uVig: 0.28, uLift: [0.0, 0.004, 0.01], uGain: [1.02, 1.0, 0.98] },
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
