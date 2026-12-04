import type { ReserviertePlaetze, Reservierungen } from './app';

export type EnrichedReservierungen = Reservierungen & {
  auffuehrungName: string;
};

export type EnrichedReserviertePlaetze = ReserviertePlaetze & {
  reservierungName: string;
  auffuehrungName: string;
  sitzplatzName: string;
};
