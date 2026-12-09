import type { ColorToken, TextRole } from "../model/types";

export type FontSlot = "heading" | "body" | "mono";

export type RoleStyle = {
  font: FontSlot;
  /** Base size in slide units (1920-wide canvas). */
  size: number;
  weight: number;
  lineHeight: number;
  /** Letter spacing in em. */
  tracking?: number;
  italic?: boolean;
  uppercase?: boolean;
  color: ColorToken;
};

export type Palette = Record<ColorToken, string> & {
  chart: string[];
  sectionBg: string;
  sectionText: string;
};

/** Title-slide composition. */
export type TitleComposition = "editorial" | "swiss" | "noir" | "atelier" | "data";
/** How slide headers are composed. */
export type HeaderComposition = "rule-top" | "index-offset" | "huge" | "soft" | "band";

export type Style = {
  id: string;
  name: string;
  description: string;
  fonts: Record<FontSlot, string>;
  palette: Palette;
  roles: Record<TextRole, RoleStyle>;
  /** Lower bound of auto-fit. */
  minFontScale: number;
  margin: { x: number; top: number; bottom: number };
  gap: number;
  composition: {
    title: TitleComposition;
    header: HeaderComposition;
    /** Left offset of content in grid columns of 12 (Swiss asymmetric grid). */
    contentOffsetCols: number;
    /** Editorial: title-body puts title in a left column. */
    splitTitleBody: boolean;
  };
  treatment: {
    card: "none" | "filled" | "outline" | "rule";
    radius: number;
    imageRadius: number;
    bullet: string;
    /** Numbers for columns / steps: "01" style, plain digits or none. */
    numbering: "padded" | "plain" | "none";
    pageNumbers: boolean;
    /** Hairline above the footer. */
    footerRule: boolean;
    ruleWidth: number;
  };
};

export type BuiltinStyleId = "editorial" | "swiss" | "noir" | "atelier" | "data";
