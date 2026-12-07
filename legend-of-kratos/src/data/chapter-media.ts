import { mediaById } from "./media";
import type { MediaItem } from "./types";

/**
 * The official image that opens each chapter of the story, where one exists.
 * Chapters from games with no official images in the archive have none.
 */
const map: Record<string, { id: string; focus?: string }> = {
  "god-of-war": { id: "gr-kratos-blades", focus: "70% 30%" },
  "fall-of-olympus": { id: "gow3-poseidon", focus: "60% 40%" },
  "between-worlds": { id: "gow18-lake" },
  ashes: { id: "gow18-forest", focus: "60% 35%" },
  "son-of-a-god": { id: "gow18-home", focus: "55% 40%" },
  "highest-peak": { id: "gow18-serpent-mimir", focus: "50% 40%" },
  "fimbulwinter-chapter": { id: "r-keyart-bg", focus: "50% 45%" },
  "fate-and-choice": { id: "r-ironwood", focus: "50% 40%" },
  "ragnarok-chapter": { id: "r-keyart3", focus: "60% 40%" },
  transformation: { id: "val-kratos-tyr", focus: "50% 35%" },
};

export function chapterImage(chapterId: string): MediaItem | undefined {
  const m = map[chapterId];
  const item = m && mediaById[m.id];
  return item ? { ...item, focus: m.focus ?? item.focus } : undefined;
}
