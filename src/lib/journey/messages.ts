/**
 * Required-field messages — WRITTEN BY THE BUILD AGENT, never by a heuristic.
 *
 * The layer knows two things about an empty required field: that it is
 * required and what its label is. Out of that it can only say „„Anreise" ist
 * ein Pflichtfeld". What the person should do instead („Bitte einen Gast
 * auswählen.") is meaning, and meaning is the agent's: the Phase-2 orchestrator
 * writes one short instruction per required field — what is needed, not why — to
 * `.intents-staging/messages.json`, the integration step validates it against
 * the app metadata and renders it into the block below. Scaffold updates keep
 * the block. Do not edit outside the markers.
 *
 * Every door reads this and nothing else: `useStepForm` (flows and public
 * pages), the generated {Entity}Dialog and the public form's server-error line.
 * A field without a sentence falls back to the label sentence — never to a
 * bare „Dieses Feld ist erforderlich".
 *
 * Required fields per entity (from the base view):
 *   - auffuehrungen: titel (Titel des Stücks), beginn (Beginn der Aufführung), anzahl_plaetze (Anzahl Plätze), preis_erwachsene (Preis Erwachsene (€)), preis_ermaessigt (Preis ermäßigt (€)), status (Status)
 *   - saalplan: reihe (Reihe), platznummer (Platznummer), bezeichnung (Bezeichnung)
 *   - reservierungen: besucher_nachname (Nachname), reservierungscode (Reservierungscode), anzahl_plaetze (Anzahl Plätze (höchstens 8)), gesamtpreis (Gesamtpreis (€)), status (Status), auffuehrung (Aufführung), besucher_vorname (Vorname)
 *   - reservierte_plaetze: reservierung (Reservierung), auffuehrung (Aufführung), sitzplatz (Sitzplatz), ticketart (Ticketart), einzelpreis (Einzelpreis (€)), status (Status)
 */
import { t, tx } from '@/i18n';
import { labelOf, type EntityKey } from './rules';

/** The writable fields of each entity — the keys a message may address (generated). */
export interface MessageFields {
  "auffuehrungen": "titel" | "beginn" | "anzahl_plaetze" | "preis_erwachsene" | "preis_ermaessigt" | "status" | "hinweis";
  "saalplan": "reihe" | "platznummer" | "bezeichnung" | "spalte" | "zeile" | "bereich";
  "reservierungen": "besucher_nachname" | "email" | "telefon" | "reservierungscode" | "anzahl_plaetze" | "gesamtpreis" | "freunde" | "status" | "bezahlt_am" | "reserviert_am" | "auffuehrung" | "besucher_vorname";
  "reservierte_plaetze": "reservierung" | "auffuehrung" | "sitzplatz" | "ticketart" | "einzelpreis" | "status";
}
export type MessageFieldKey<E extends EntityKey> = E extends keyof MessageFields ? MessageFields[E] : never;

export const REQUIRED_MESSAGES: { [E in EntityKey]?: Partial<Record<MessageFieldKey<E>, string>> } = {
  // <custom:messages>
  auffuehrungen: { titel: "Bitte den Titel des Stücks eingeben.", beginn: "Bitte Datum und Uhrzeit des Beginns wählen.", anzahl_plaetze: "Bitte die Anzahl der Plätze eingeben.", preis_erwachsene: "Bitte den Preis für Erwachsene eingeben.", preis_ermaessigt: "Bitte den ermäßigten Preis eingeben.", status: "Bitte einen Status wählen." },
  saalplan: { reihe: "Bitte die Reihe eingeben.", platznummer: "Bitte die Platznummer eingeben.", bezeichnung: "Bitte die Platzbezeichnung eingeben." },
  reservierungen: { besucher_nachname: "Bitte den Nachnamen eingeben.", besucher_vorname: "Bitte den Vornamen eingeben.", reservierungscode: "Bitte einen Reservierungscode eingeben.", anzahl_plaetze: "Bitte die Anzahl der Plätze eingeben.", gesamtpreis: "Bitte den Gesamtpreis eingeben.", status: "Bitte einen Status wählen.", auffuehrung: "Bitte eine Aufführung auswählen." },
  reservierte_plaetze: { reservierung: "Bitte eine Reservierung auswählen.", auffuehrung: "Bitte eine Aufführung auswählen.", sitzplatz: "Bitte einen Sitzplatz auswählen.", ticketart: "Bitte die Ticketart wählen.", einzelpreis: "Bitte den Einzelpreis eingeben.", status: "Bitte einen Status wählen." },
  // </custom:messages>
};

/** The sentence shown when `key` of `entity` is required and empty — the
 *  agent's own text (translated at runtime like every page string), else the
 *  label sentence. Call it while rendering, not at module scope. */
export function requiredMessage(entity: EntityKey, key: string): string {
  const own = (REQUIRED_MESSAGES as Record<string, Record<string, string | undefined> | undefined>)[entity]?.[key];
  if (own && own.trim()) return tx(own);
  return t('v_required', { label: labelOf(entity, key) });
}

/** True when the agent wrote a sentence for the field. */
export function hasOwnMessage(entity: EntityKey, key: string): boolean {
  const own = (REQUIRED_MESSAGES as Record<string, Record<string, string | undefined> | undefined>)[entity]?.[key];
  return Boolean(own && own.trim());
}
