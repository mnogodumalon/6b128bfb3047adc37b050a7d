// Auto-generated. Per-entity form-enhancements config for "Reservierungen".
// Written by the backend form polish (app/services/form_polish.py) from the
// generator's manifest; scripts/parse-formulas.mjs expands the formula strings.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: [{"row": ["besucher_vorname", "besucher_nachname"], "cols": "1fr 1fr"}, "reservierungscode", "auffuehrung", {"row": ["anzahl_plaetze", "gesamtpreis"], "cols": "1fr 1fr"}, "status", {"row": ["reserviert_am", "bezahlt_am"], "cols": "1fr 1fr"}, {"row": ["email", "telefon"], "cols": "1fr 1fr"}, "freunde"],
  defaults: {
    'status': { kind: 'lookup', key: 'reserviert', label: 'Reserviert' },
    'anzahl_plaetze': { kind: 'literal', value: 1 },
  },
  computed: {
    'gesamtpreis': { op: 'mul', left: { kind: 'field', key: 'anzahl_plaetze' }, right: { kind: 'applookup', ownKey: 'auffuehrung', lookupKey: 'preis_erwachsene' } },
  },
  numberFields: {
    'anzahl_plaetze': { max: 8 },
  },
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
