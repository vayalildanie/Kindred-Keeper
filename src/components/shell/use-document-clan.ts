import { useEffect } from "react";
import type { ClanKey, ClanStyle } from "@/lib/clans";

/**
 * Mirrors the character's clan and visual style onto <html data-clan data-style>, so content
 * portalled to <body> (sheets, dialogs) inherits the clan tokens. Removes both on unmount.
 */
export function useDocumentClan(clan: ClanKey | null, style?: ClanStyle): void {
  useEffect(() => {
    const root = document.documentElement;
    if (clan) root.dataset.clan = clan;
    else delete root.dataset.clan;
    if (clan && style) root.dataset.style = style;
    else delete root.dataset.style;
    return () => {
      delete root.dataset.clan;
      delete root.dataset.style;
    };
  }, [clan, style]);
}
