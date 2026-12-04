import { lookupLabel } from '@/i18n';

// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
/** A raw record URL (applookup reference). NEVER render this directly
 *  in JSX — it is a URL, not a display value. Show the enriched `*Name`
 *  field or resolve it via the entity map instead. Assignable to/from
 *  string everywhere; the `& {}` keeps the alias NAME visible in tsc
 *  error messages (a plain primitive alias gets normalized away). */
export type RecordUrl = string & {};
export type GeoLocation = { lat: number; long: number; info?: string };
/** A geo value as the REST API takes it on WRITE: `info` is required there
 *  (400 illegal_field_value "must contain the key 'info'" without it). A point
 *  nobody named — the device's position, a map click — is named by its
 *  coordinates. Every write path calls this (service, public client); anything
 *  that is not a point passes through untouched. */
export function geoForWire(v: unknown): unknown {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const g = v as { lat?: unknown; long?: unknown; info?: unknown };
  if (typeof g.lat !== 'number' || typeof g.long !== 'number') return v;
  if (typeof g.info === 'string' && g.info.trim()) return v;
  return { ...g, info: `${g.lat.toFixed(5)}, ${g.long.toFixed(5)}` };
}

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Auffuehrungen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    titel?: string;
    beginn?: string; // Format: YYYY-MM-DD oder ISO String
    anzahl_plaetze?: number;
    preis_erwachsene?: number;
    preis_ermaessigt?: number;
    status?: LookupValue;
    hinweis?: string;
  };
}

export interface Saalplan {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    reihe?: string;
    platznummer?: number;
    bezeichnung?: string;
    spalte?: number;
    zeile?: number;
    bereich?: string;
  };
}

export interface Reservierungen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    besucher_nachname?: string;
    email?: string;
    telefon?: string;
    reservierungscode?: string;
    anzahl_plaetze?: number;
    gesamtpreis?: number;
    freunde?: string;
    status?: LookupValue;
    bezahlt_am?: string; // Format: YYYY-MM-DD oder ISO String
    reserviert_am?: string; // Format: YYYY-MM-DD oder ISO String
    auffuehrung?: RecordUrl; // applookup -> URL zu 'Auffuehrungen' Record
    besucher_vorname?: string;
  };
}

export interface ReserviertePlaetze {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    reservierung?: RecordUrl; // applookup -> URL zu 'Reservierungen' Record
    auffuehrung?: RecordUrl; // applookup -> URL zu 'Auffuehrungen' Record
    sitzplatz?: RecordUrl; // applookup -> URL zu 'Saalplan' Record
    ticketart?: LookupValue;
    einzelpreis?: number;
    status?: LookupValue;
  };
}

export const APP_IDS = {
  AUFFUEHRUNGEN: '6b128bdd9f2a24823fc5f801',
  SAALPLAN: '6b128be15110ce6d46e6b839',
  RESERVIERUNGEN: '6b128be219bace4743c468c9',
  RESERVIERTE_PLAETZE: '6b128be31893acccd9827fb0',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'auffuehrungen': {
    status: [{ key: "vorverkauf_offen", get label() { return lookupLabel('auffuehrungen', 'status', "vorverkauf_offen") ?? "Vorverkauf offen"; } }, { key: "ausverkauft", get label() { return lookupLabel('auffuehrungen', 'status', "ausverkauft") ?? "Ausverkauft"; } }, { key: "abgesagt", get label() { return lookupLabel('auffuehrungen', 'status', "abgesagt") ?? "Abgesagt"; } }],
  },
  'reservierungen': {
    status: [{ key: "reserviert", get label() { return lookupLabel('reservierungen', 'status', "reserviert") ?? "Reserviert"; } }, { key: "bezahlt", get label() { return lookupLabel('reservierungen', 'status', "bezahlt") ?? "Bezahlt"; } }, { key: "storniert", get label() { return lookupLabel('reservierungen', 'status', "storniert") ?? "Storniert"; } }, { key: "verfallen", get label() { return lookupLabel('reservierungen', 'status', "verfallen") ?? "Verfallen"; } }],
  },
  'reservierte_plaetze': {
    ticketart: [{ key: "erwachsene", get label() { return lookupLabel('reservierte_plaetze', 'ticketart', "erwachsene") ?? "Erwachsene (14 €)"; } }, { key: "ermaessigt", get label() { return lookupLabel('reservierte_plaetze', 'ticketart', "ermaessigt") ?? "Ermäßigt (9 €)"; } }],
    status: [{ key: "aktiv", get label() { return lookupLabel('reservierte_plaetze', 'status', "aktiv") ?? "Aktiv"; } }, { key: "storniert", get label() { return lookupLabel('reservierte_plaetze', 'status', "storniert") ?? "Storniert"; } }],
  },
};

// Optimistic LookupValue writes: never re-type a label — resolve the schema
// option instead (its label is a locale-aware getter; falls back to the key).
// WRONG: status: { key: 'offen', label: 'Offen' }   (frozen in one language)
// RIGHT: status: lookupOption('<appKey>', 'status', 'offen')
export function lookupOption(app: string, field: string, key: string): LookupValue {
  return LOOKUP_OPTIONS[app]?.[field]?.find(o => o.key === key) ?? { key, label: key };
}

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'auffuehrungen': {
    'titel': 'string/text',
    'beginn': 'date/datetimeminute',
    'anzahl_plaetze': 'number',
    'preis_erwachsene': 'number',
    'preis_ermaessigt': 'number',
    'status': 'lookup/select',
    'hinweis': 'string/textarea',
  },
  'saalplan': {
    'reihe': 'string/text',
    'platznummer': 'number',
    'bezeichnung': 'string/text',
    'spalte': 'number',
    'zeile': 'number',
    'bereich': 'string/text',
  },
  'reservierungen': {
    'besucher_nachname': 'string/text',
    'email': 'string/email',
    'telefon': 'string/tel',
    'reservierungscode': 'string/text',
    'anzahl_plaetze': 'number',
    'gesamtpreis': 'number',
    'freunde': 'string/textarea',
    'status': 'lookup/select',
    'bezahlt_am': 'date/datetimeminute',
    'reserviert_am': 'date/datetimeminute',
    'auffuehrung': 'applookup/select',
    'besucher_vorname': 'string/text',
  },
  'reservierte_plaetze': {
    'reservierung': 'applookup/select',
    'auffuehrung': 'applookup/select',
    'sitzplatz': 'applookup/select',
    'ticketart': 'lookup/radio',
    'einzelpreis': 'number',
    'status': 'lookup/select',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateAuffuehrungen = StripLookup<Auffuehrungen['fields']>;
export type CreateSaalplan = StripLookup<Saalplan['fields']>;
export type CreateReservierungen = StripLookup<Reservierungen['fields']>;
export type CreateReserviertePlaetze = StripLookup<ReserviertePlaetze['fields']>;