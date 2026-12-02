import { withBase } from "./base-path";
import { DISCIPLINES } from "./sheet/names";

/**
 * The traced Dark Pack symbol for one of the 12 Disciplines (public/discipline-art/, not MIT), or null for a
 * Discipline the app doesn't know (a Storyteller's own), which gets a plain diamond instead.
 */
export function disciplineArtUrl(key: string): string | null {
  return DISCIPLINES.includes(key) ? withBase(`/discipline-art/${key}.svg`) : null;
}
