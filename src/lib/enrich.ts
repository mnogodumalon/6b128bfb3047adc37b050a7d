import type { EnrichedReserviertePlaetze, EnrichedReservierungen } from '@/types/enriched';
import type { Auffuehrungen, ReserviertePlaetze, Reservierungen, Saalplan } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { displayPart } from '@/lib/journey/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => displayPart(r.fields[f])).filter(Boolean).join(' ').trim();
}

interface ReservierungenMaps {
  auffuehrungenMap: Map<string, Auffuehrungen>;
}

export function enrichReservierungen(
  reservierungen: Reservierungen[],
  maps: ReservierungenMaps
): EnrichedReservierungen[] {
  return reservierungen.map(r => ({
    ...r,
    auffuehrungName: resolveDisplay(r.fields.auffuehrung, maps.auffuehrungenMap, 'titel'),
  }));
}

interface ReserviertePlaetzeMaps {
  reservierungenMap: Map<string, Reservierungen>;
  auffuehrungenMap: Map<string, Auffuehrungen>;
  saalplanMap: Map<string, Saalplan>;
}

export function enrichReserviertePlaetze(
  reserviertePlaetze: ReserviertePlaetze[],
  maps: ReserviertePlaetzeMaps
): EnrichedReserviertePlaetze[] {
  return reserviertePlaetze.map(r => ({
    ...r,
    reservierungName: resolveDisplay(r.fields.reservierung, maps.reservierungenMap, 'besucher_nachname'),
    auffuehrungName: resolveDisplay(r.fields.auffuehrung, maps.auffuehrungenMap, 'titel'),
    sitzplatzName: resolveDisplay(r.fields.sitzplatz, maps.saalplanMap, 'bezeichnung'),
  }));
}
