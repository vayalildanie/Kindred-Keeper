import { useEffect } from "react";
import type { ClanKey } from "@/lib/clans";

/**
 * Mirrors the character's clan onto <html data-clan>, so content portalled to <body>
 * (sheets, dialogs) inherits the clan tokens. Removes it on unmount.
 */
export function useDocumentClan(clan: ClanKey | null): void {
  useEffect(() => {
    const root = document.documentElement;
    if (clan) root.dataset.clan = clan;
    else delete root.dataset.clan;
    return () => {
      delete root.dataset.clan;
    };
  }, [clan]);
}
