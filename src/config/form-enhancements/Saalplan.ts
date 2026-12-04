// Auto-generated. Per-entity form-enhancements config for "Saalplan".
// Written by the backend form polish (app/services/form_polish.py) from the
// generator's manifest; scripts/parse-formulas.mjs expands the formula strings.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: ["bezeichnung", {"row": ["reihe", "platznummer"], "cols": "1fr 1fr"}, {"row": ["spalte", "zeile"], "cols": "1fr 1fr"}, "bereich"],
  defaults: {},
  computed: {},
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
