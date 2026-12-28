import { useState } from "react";
import type { AdvantageSection } from "@/lib/sheet/read-advantages";

export interface AdvantageDraft {
  section: AdvantageSection;
  name: string;
  dots: number;
  note: string;
  /** A thin-blood's own merit or flaw (1.14). Outside ordinary editing of a thin-blood it counts as an ordinary one. */
  thinBlood: boolean;
}

/** Text typed into Story's forms and not added yet; null while a form is closed. */
export interface DraftValues {
  conviction: { conviction: string; touchstone: string } | null;
  advantage: AdvantageDraft | null;
  flaw: AdvantageDraft | null;
}

export interface Drafts {
  values: DraftValues;
  set<K extends keyof DraftValues>(form: K, value: DraftValues[K]): void;
}

const NONE: DraftValues = { conviction: null, advantage: null, flaw: null };

/**
 * 1.13: the forms' text, held by the shell so it outlives the page: the lock is on More, so locking and unlocking
 * leaves Story. Another character starts with every form closed.
 */
export function useDrafts(storageKey: string | null): Drafts {
  const [state, setState] = useState({ storageKey, values: NONE });
  if (state.storageKey !== storageKey) setState({ storageKey, values: NONE });
  return {
    values: state.storageKey === storageKey ? state.values : NONE,
    set: (form, value) => setState((s) => ({ ...s, values: { ...s.values, [form]: value } })),
  };
}
