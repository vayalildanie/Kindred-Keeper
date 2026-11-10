export type ScreenKey = "core" | "powers" | "story" | "advance" | "combat" | "roll";

export const SCREEN_LABELS: Record<ScreenKey, string> = {
  core: "Core",
  powers: "Powers",
  story: "Story",
  advance: "Advance",
  combat: "Combat",
  roll: "Roll",
};

export const TOP_TABS: ScreenKey[] = ["core", "powers", "story", "advance", "combat"];
