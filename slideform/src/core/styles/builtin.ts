import type { TextRole } from "../model/types";
import type { RoleStyle, Style } from "./types";

type Roles = Record<TextRole, RoleStyle>;

const editorial: Style = {
  id: "editorial",
  name: "Editorial",
  description: "Журнальная вёрстка: антиква, асимметрия, тонкие линейки",
  fonts: { heading: "Lora", body: "Inter", mono: "IBM Plex Mono" },
  palette: {
    bg: "#f6f3ec",
    surface: "#ece6da",
    text: "#1c1b18",
    muted: "#6f6a60",
    accent: "#b33a1f",
    accent2: "#1f3a5f",
    line: "#cfc7b8",
    onAccent: "#ffffff",
    chart: ["#1f3a5f", "#b33a1f", "#8c8273", "#c9a227", "#4f6d7a", "#a3a093"],
    sectionBg: "#1c1b18",
    sectionText: "#f6f3ec",
  },
  roles: {
    title: { font: "heading", size: 80, weight: 500, lineHeight: 1.12, tracking: -0.01, color: "text" },
    subtitle: { font: "heading", size: 40, weight: 400, lineHeight: 1.3, italic: true, color: "muted" },
    eyebrow: {
      font: "body",
      size: 21,
      weight: 600,
      lineHeight: 1.3,
      tracking: 0.14,
      uppercase: true,
      color: "accent",
    },
    heading: { font: "heading", size: 40, weight: 600, lineHeight: 1.2, color: "text" },
    body: { font: "body", size: 32, weight: 400, lineHeight: 1.5, color: "text" },
    caption: { font: "body", size: 24, weight: 400, lineHeight: 1.45, color: "muted" },
    quote: { font: "heading", size: 64, weight: 400, lineHeight: 1.25, italic: true, color: "text" },
    metric: { font: "heading", size: 150, weight: 500, lineHeight: 1, tracking: -0.02, color: "accent" },
    label: { font: "body", size: 26, weight: 500, lineHeight: 1.35, color: "text" },
    footer: {
      font: "body",
      size: 19,
      weight: 500,
      lineHeight: 1.3,
      tracking: 0.06,
      uppercase: true,
      color: "muted",
    },
  },
  minFontScale: 0.78,
  margin: { x: 128, top: 104, bottom: 112 },
  gap: 56,
  composition: { title: "editorial", header: "rule-top", contentOffsetCols: 0, splitTitleBody: true },
  treatment: {
    card: "rule",
    radius: 0,
    imageRadius: 0,
    bullet: "—",
    numbering: "plain",
    pageNumbers: true,
    footerRule: true,
    ruleWidth: 1.5,
  },
};

const swiss: Style = {
  id: "swiss",
  name: "Swiss",
  description: "Строгий гротеск, модульная сетка, крупные индексы, один красный акцент",
  fonts: { heading: "Inter Tight", body: "Inter", mono: "IBM Plex Mono" },
  palette: {
    bg: "#ffffff",
    surface: "#f1f1f1",
    text: "#111111",
    muted: "#6b6b6b",
    accent: "#e3000f",
    accent2: "#111111",
    line: "#111111",
    onAccent: "#ffffff",
    chart: ["#111111", "#e3000f", "#8a8a8a", "#c4c4c4", "#555555", "#e8e8e8"],
    sectionBg: "#e3000f",
    sectionText: "#ffffff",
  },
  roles: {
    title: { font: "heading", size: 88, weight: 700, lineHeight: 1.02, tracking: -0.03, color: "text" },
    subtitle: { font: "heading", size: 40, weight: 500, lineHeight: 1.2, tracking: -0.01, color: "text" },
    eyebrow: { font: "heading", size: 24, weight: 700, lineHeight: 1.2, color: "accent" },
    heading: { font: "heading", size: 38, weight: 700, lineHeight: 1.12, tracking: -0.015, color: "text" },
    body: { font: "body", size: 30, weight: 400, lineHeight: 1.42, color: "text" },
    caption: { font: "body", size: 23, weight: 400, lineHeight: 1.4, color: "muted" },
    quote: { font: "heading", size: 72, weight: 600, lineHeight: 1.08, tracking: -0.025, color: "text" },
    metric: { font: "heading", size: 176, weight: 700, lineHeight: 0.95, tracking: -0.045, color: "text" },
    label: { font: "body", size: 26, weight: 500, lineHeight: 1.3, color: "text" },
    footer: { font: "body", size: 19, weight: 500, lineHeight: 1.3, color: "muted" },
  },
  minFontScale: 0.75,
  margin: { x: 96, top: 88, bottom: 96 },
  gap: 48,
  composition: { title: "swiss", header: "index-offset", contentOffsetCols: 2, splitTitleBody: false },
  treatment: {
    card: "rule",
    radius: 0,
    imageRadius: 0,
    bullet: "■",
    numbering: "padded",
    pageNumbers: true,
    footerRule: false,
    ruleWidth: 4,
  },
};

const noir: Style = {
  id: "noir",
  name: "Noir",
  description: "Тёмный фон, высокий контраст, крупная типографика, минимум элементов",
  fonts: { heading: "Unbounded", body: "Manrope", mono: "IBM Plex Mono" },
  palette: {
    bg: "#0e0f11",
    surface: "#1a1b1f",
    text: "#f3f2ee",
    muted: "#8d8d92",
    accent: "#d4ff3a",
    accent2: "#a6e3ff",
    line: "#2c2d32",
    onAccent: "#0e0f11",
    chart: ["#d4ff3a", "#f3f2ee", "#6e6f75", "#a6e3ff", "#ff8a5b", "#3c3d42"],
    sectionBg: "#d4ff3a",
    sectionText: "#0e0f11",
  },
  roles: {
    title: { font: "heading", size: 76, weight: 600, lineHeight: 1.08, tracking: -0.02, color: "text" },
    subtitle: { font: "body", size: 38, weight: 400, lineHeight: 1.35, color: "muted" },
    eyebrow: {
      font: "body",
      size: 22,
      weight: 700,
      lineHeight: 1.3,
      tracking: 0.16,
      uppercase: true,
      color: "accent",
    },
    heading: { font: "heading", size: 34, weight: 600, lineHeight: 1.2, tracking: -0.01, color: "text" },
    body: { font: "body", size: 31, weight: 400, lineHeight: 1.5, color: "text" },
    caption: { font: "body", size: 24, weight: 400, lineHeight: 1.45, color: "muted" },
    quote: { font: "heading", size: 60, weight: 500, lineHeight: 1.2, tracking: -0.02, color: "text" },
    metric: { font: "heading", size: 150, weight: 600, lineHeight: 1, tracking: -0.04, color: "accent" },
    label: { font: "body", size: 26, weight: 500, lineHeight: 1.35, color: "text" },
    footer: {
      font: "body",
      size: 19,
      weight: 600,
      lineHeight: 1.3,
      tracking: 0.12,
      uppercase: true,
      color: "muted",
    },
  },
  minFontScale: 0.75,
  margin: { x: 120, top: 112, bottom: 104 },
  gap: 64,
  composition: { title: "noir", header: "huge", contentOffsetCols: 0, splitTitleBody: false },
  treatment: {
    card: "filled",
    radius: 4,
    imageRadius: 4,
    bullet: "·",
    numbering: "padded",
    pageNumbers: true,
    footerRule: false,
    ruleWidth: 2,
  },
};

const atelier: Style = {
  id: "atelier",
  name: "Atelier",
  description: "Тёплая бумага, мягкие формы, гуманистический шрифт, много воздуха",
  fonts: { heading: "Alegreya", body: "Alegreya Sans", mono: "IBM Plex Mono" },
  palette: {
    bg: "#f3ede4",
    surface: "#e9dfd1",
    text: "#2b2620",
    muted: "#7a6f63",
    accent: "#b5532f",
    accent2: "#5e7254",
    line: "#d6c8b4",
    onAccent: "#fff8f0",
    chart: ["#b5532f", "#5e7254", "#d19a66", "#8c7a6b", "#3f4b5b", "#c7b8a3"],
    sectionBg: "#5e7254",
    sectionText: "#f3ede4",
  },
  roles: {
    title: { font: "heading", size: 80, weight: 500, lineHeight: 1.1, color: "text" },
    subtitle: { font: "body", size: 38, weight: 400, lineHeight: 1.35, color: "muted" },
    eyebrow: {
      font: "body",
      size: 24,
      weight: 500,
      lineHeight: 1.3,
      tracking: 0.08,
      uppercase: true,
      color: "accent2",
    },
    heading: { font: "heading", size: 40, weight: 600, lineHeight: 1.2, color: "text" },
    body: { font: "body", size: 33, weight: 400, lineHeight: 1.45, color: "text" },
    caption: { font: "body", size: 25, weight: 400, lineHeight: 1.4, color: "muted" },
    quote: { font: "heading", size: 64, weight: 400, lineHeight: 1.22, italic: true, color: "text" },
    metric: { font: "heading", size: 144, weight: 500, lineHeight: 1, color: "accent" },
    label: { font: "body", size: 28, weight: 500, lineHeight: 1.3, color: "text" },
    footer: { font: "body", size: 21, weight: 400, lineHeight: 1.3, color: "muted" },
  },
  minFontScale: 0.8,
  margin: { x: 136, top: 112, bottom: 112 },
  gap: 48,
  composition: { title: "atelier", header: "soft", contentOffsetCols: 0, splitTitleBody: false },
  treatment: {
    card: "filled",
    radius: 28,
    imageRadius: 28,
    bullet: "•",
    numbering: "plain",
    pageNumbers: false,
    footerRule: false,
    ruleWidth: 2,
  },
};

const data: Style = {
  id: "data",
  name: "Data",
  description: "Плотная информационная подача, моноширинные цифры, акцент на графиках",
  fonts: { heading: "IBM Plex Sans", body: "IBM Plex Sans", mono: "IBM Plex Mono" },
  palette: {
    bg: "#fbfbfa",
    surface: "#eff1f3",
    text: "#14171c",
    muted: "#5d6570",
    accent: "#1652f0",
    accent2: "#00a389",
    line: "#d9dde3",
    onAccent: "#ffffff",
    chart: ["#1652f0", "#00a389", "#f2a900", "#7a8699", "#e0465e", "#9bb5ff"],
    sectionBg: "#14171c",
    sectionText: "#fbfbfa",
  },
  roles: {
    title: { font: "heading", size: 64, weight: 600, lineHeight: 1.12, tracking: -0.015, color: "text" },
    subtitle: { font: "heading", size: 34, weight: 400, lineHeight: 1.35, color: "muted" },
    eyebrow: {
      font: "mono",
      size: 20,
      weight: 500,
      lineHeight: 1.3,
      tracking: 0.06,
      uppercase: true,
      color: "accent",
    },
    heading: { font: "heading", size: 32, weight: 600, lineHeight: 1.2, color: "text" },
    body: { font: "body", size: 28, weight: 400, lineHeight: 1.45, color: "text" },
    caption: { font: "body", size: 22, weight: 400, lineHeight: 1.4, color: "muted" },
    quote: { font: "heading", size: 52, weight: 500, lineHeight: 1.25, color: "text" },
    metric: { font: "mono", size: 124, weight: 500, lineHeight: 1, tracking: -0.04, color: "text" },
    label: { font: "body", size: 24, weight: 500, lineHeight: 1.35, color: "muted" },
    footer: { font: "mono", size: 18, weight: 400, lineHeight: 1.3, color: "muted" },
  },
  minFontScale: 0.75,
  margin: { x: 96, top: 80, bottom: 88 },
  gap: 40,
  composition: { title: "data", header: "band", contentOffsetCols: 0, splitTitleBody: false },
  treatment: {
    card: "outline",
    radius: 6,
    imageRadius: 6,
    bullet: "–",
    numbering: "padded",
    pageNumbers: true,
    footerRule: true,
    ruleWidth: 1.5,
  },
};

/** Size multipliers applied to every built-in style (keeps the definitions readable). */
const SIZE_K: Partial<Record<TextRole, number>> = {
  title: 1.08,
  subtitle: 1.05,
  eyebrow: 1.1,
  heading: 1.18,
  body: 1.2,
  caption: 1.18,
  label: 1.15,
  metric: 1.08,
  quote: 1.04,
};

function withScale(s: Style): Style {
  const roles = { ...s.roles } as Roles;
  for (const [role, k] of Object.entries(SIZE_K) as [TextRole, number][])
    roles[role] = { ...roles[role], size: Math.round(roles[role].size * k) };
  return { ...s, roles };
}

export const BUILTIN_STYLES: Style[] = [editorial, swiss, noir, atelier, data].map(withScale);

const byId = new Map(BUILTIN_STYLES.map((s) => [s.id, s]));
const custom = new Map<string, Style>();

export function registerStyle(style: Style) {
  custom.set(style.id, style);
}

export function getStyle(id: string): Style {
  return byId.get(id) ?? custom.get(id) ?? editorial;
}

export function listStyles(): Style[] {
  return [...BUILTIN_STYLES, ...custom.values()];
}
