import { useMemo, useState } from 'react';
import { addMinutes, format, parseISO } from 'date-fns';
import { IconAlertTriangle, IconArmchair, IconCash, IconPhonePlus, IconSearch, IconTicket, IconX } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { DashboardGrid } from '@/components/DashboardGrid';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { flowActionFor, countOf } from '@/config/plan';
import { extractRecordId } from '@/services/livingAppsService';
import { formatCurrency, formatDateTime, lookupKey } from '@/lib/formatters';
import { useClock, gruss, namen } from '@/lib/polish';
import { tx, appLabel, dateFnsLocale } from '@/i18n';
import type { EnrichedReservierungen } from '@/types/enriched';

type StatusFilter = 'offen' | 'bezahlt' | 'alle';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { auffuehrungen, reserviertePlaetze } = data;
  const crud = useEntityCrud(data, {
    footer: (top) => {
      if (top.type !== 'reservierungen') return undefined;
      if (lookupKey(top.record.fields.status) !== 'reserviert') return undefined;
      const go = flowActionFor('reservierungen', 'status', top.record.record_id, 'bezahlt');
      return go ? { label: tx('Als bezahlt abhaken'), onClick: go } : undefined;
    },
  });
  const enrichedReservierungen = crud.enriched.reservierungen;
  const clock = useClock();

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('offen');
  const [showId, setShowId] = useState<string | null>(null);

  const todayKey = format(clock, 'yyyy-MM-dd');

  const info = useMemo(() => {
    const showById = new Map(auffuehrungen.map(a => [a.record_id, a]));
    const resById = new Map(enrichedReservierungen.map(r => [r.record_id, r]));
    // active seats per show: seat is aktiv AND its reservation is not storniert/verfallen
    const taken = new Map<string, number>();
    for (const p of reserviertePlaetze) {
      if (lookupKey(p.fields.status) !== 'aktiv') continue;
      const sid = extractRecordId(p.fields.auffuehrung);
      if (!sid) continue;
      const rid = extractRecordId(p.fields.reservierung);
      const rs = rid ? lookupKey(resById.get(rid)?.fields.status) : undefined;
      if (rs === 'storniert' || rs === 'verfallen') continue;
      taken.set(sid, (taken.get(sid) ?? 0) + 1);
    }
    const shows = [...auffuehrungen]
      .sort((a, b) => (a.fields.beginn ?? '').localeCompare(b.fields.beginn ?? ''))
      .map(a => {
        const total = a.fields.anzahl_plaetze ?? 0;
        const used = taken.get(a.record_id) ?? 0;
        return { rec: a, total, used, free: Math.max(0, total - used) };
      });
    return { showById, shows };
  }, [auffuehrungen, enrichedReservierungen, reserviertePlaetze]);

  const startOf = (r: EnrichedReservierungen) => {
    const id = extractRecordId(r.fields.auffuehrung);
    const b = id ? info.showById.get(id)?.fields.beginn : undefined;
    return b ? parseISO(b) : null;
  };

  const open = enrichedReservierungen.filter(r => lookupKey(r.fields.status) === 'reserviert');
  const expiring = open.filter(r => {
    const s = startOf(r);
    return s ? clock >= addMinutes(s, -15) : false;
  });
  const todayOpen = open.filter(r => {
    const s = startOf(r);
    return s ? format(s, 'yyyy-MM-dd') === todayKey : false;
  });

  const nameOf = (r: EnrichedReservierungen) =>
    [r.fields.besucher_vorname, r.fields.besucher_nachname].filter(Boolean).join(' ');

  const markPaid = (r: EnrichedReservierungen) => flowActionFor('reservierungen', 'status', r.record_id, 'bezahlt');

  const q = query.trim().toLowerCase();
  const rows = enrichedReservierungen
    .filter(r => {
      const k = lookupKey(r.fields.status);
      if (status === 'offen' && k !== 'reserviert') return false;
      if (status === 'bezahlt' && k !== 'bezahlt') return false;
      if (showId && extractRecordId(r.fields.auffuehrung) !== showId) return false;
      if (q) {
        const hay = `${r.fields.reservierungscode ?? ''} ${nameOf(r)} ${r.fields.telefon ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => (startOf(a)?.getTime() ?? 0) - (startOf(b)?.getTime() ?? 0));

  const statusColor = (k?: string) =>
    k === 'bezahlt' ? 'text-emerald-600' : k === 'reserviert' ? 'text-amber-600' : 'text-muted-foreground';

  const contextLine = todayOpen.length > 0
    ? tx`Heute Abend noch nicht bezahlt: ${namen(todayOpen.map(r => r.fields.besucher_nachname ?? ''))}.`
    : open.length > 0
      ? tx`Offen sind ${namen(open.map(r => r.fields.besucher_nachname ?? ''))} — heute ist nichts mehr zu kassieren.`
      : tx`Alle Reservierungen sind bezahlt oder erledigt.`;

  const hero = auffuehrungen.length === 0 ? (
    <HeroBanner
      icon={<IconTicket size={48} />}
      action={{ label: tx('Erste Aufführung anlegen'), onClick: () => crud.auffuehrungen.openCreate({}) }}
    >
      {tx('Lege deine erste Aufführung an — danach können Besucher Plätze reservieren.')}
    </HeroBanner>
  ) : expiring.length > 0 ? (
    <HeroBanner
      icon={<IconAlertTriangle size={18} />}
      action={{ label: tx('Als verfallen eintragen'), onClick: () => crud.reservierungen.openEdit(expiring[0]) }}
    >
      <b>{namen(expiring.map(r => r.fields.besucher_nachname ?? ''))}</b>{' '}
      {tx('— nicht bezahlt, weniger als 15 Minuten bis Beginn: die Plätze verfallen.')}
    </HeroBanner>
  ) : undefined;

  const evenings = (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {info.shows.map(({ rec, total, used, free }) => {
        const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
        const active = showId === rec.record_id;
        const cancelled = lookupKey(rec.fields.status) === 'abgesagt';
        return (
          <button
            key={rec.record_id}
            type="button"
            onClick={() => setShowId(active ? null : rec.record_id)}
            className={`min-w-0 overflow-hidden rounded-2xl border bg-card p-3 text-left transition-colors hover:bg-muted/50 ${active ? 'border-primary ring-2 ring-primary/30' : 'border-border'}`}
          >
            <div className="truncate text-xs text-muted-foreground">
              {rec.fields.beginn ? format(parseISO(rec.fields.beginn), 'EEE d.M. · HH:mm', { locale: dateFnsLocale() }) : '—'}
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className={`text-2xl font-semibold ${cancelled ? 'text-muted-foreground line-through' : free === 0 ? 'text-destructive' : ''}`}>{free}</span>
              <span className="truncate text-xs text-muted-foreground">{tx('frei von')} {total}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className={`h-full rounded-full ${pct >= 90 ? 'bg-amber-500' : 'bg-primary'}`} style={{ width: `${pct}%` }} />
            </div>
          </button>
        );
      })}
    </div>
  );

  const filterChips: { key: StatusFilter; label: string }[] = [
    { key: 'offen', label: tx('Offen') },
    { key: 'bezahlt', label: tx('Bezahlt') },
    { key: 'alle', label: tx('Alle') },
  ];

  const primary = (
    <div className="space-y-3 overflow-hidden rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{tx('Abendkasse')}</h2>
        <div className="flex flex-wrap gap-1.5">
          {filterChips.map(c => (
            <Button key={c.key} size="sm" variant={status === c.key ? 'default' : 'outline'} onClick={() => setStatus(c.key)}>
              {c.label}
            </Button>
          ))}
        </div>
      </div>
      <div className="relative">
        <IconSearch size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={tx('Reservierungscode oder Name eingeben')}
          className="pl-9"
        />
      </div>
      {showId && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="min-w-0 truncate">{info.showById.get(showId)?.fields.titel} · {formatDateTime(info.showById.get(showId)?.fields.beginn)}</span>
          <Button size="sm" variant="ghost" onClick={() => setShowId(null)}><IconX size={14} className="shrink-0" />{tx('Alle Abende')}</Button>
        </div>
      )}
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {q ? tx('Keine Reservierung zu diesem Code oder Namen gefunden.') : tx('Keine Reservierungen in dieser Ansicht.')}
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.slice(0, 30).map(r => {
            const k = lookupKey(r.fields.status);
            const go = k === 'reserviert' ? markPaid(r) : null;
            const s = startOf(r);
            return (
              <li key={r.record_id}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => crud.reservierungen.openDetail(r)}
                  onKeyDown={e => { if (e.key === 'Enter') crud.reservierungen.openDetail(r); }}
                  className="flex cursor-pointer flex-wrap items-center gap-3 py-3 hover:bg-muted/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="truncate font-medium">{nameOf(r)}</span>
                      <span className="font-mono text-xs text-muted-foreground">{r.fields.reservierungscode}</span>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      <span className={`font-medium ${statusColor(k)}`}>{r.fields.status?.label}</span>
                      {' · '}{s ? format(s, 'EEE d.M. HH:mm', { locale: dateFnsLocale() }) : r.auffuehrungName}
                      {' · '}{countOf('reservierte_plaetze', r.fields.anzahl_plaetze ?? 0, appLabel('reservierte_plaetze'))}
                      {' · '}{formatCurrency(r.fields.gesamtpreis)}
                    </div>
                  </div>
                  {go && (
                    <Button size="sm" onClick={e => { e.stopPropagation(); go(); }}>
                      <IconCash size={16} className="shrink-0" />{tx('Bezahlt')}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  const aside = (
    <WorkList
      title={tx('Heute noch nicht bezahlt')}
      icon={<IconCash size={16} />}
      items={todayOpen.map(r => {
        const go = markPaid(r);
        const s = startOf(r);
        return {
          id: r.record_id,
          title: nameOf(r),
          secondLine: (
            <>
              <span className="font-medium text-amber-600">{r.fields.status?.label}</span>
              <span className="text-muted-foreground"> · {s ? format(s, 'HH:mm') : ''} · {formatCurrency(r.fields.gesamtpreis)}</span>
            </>
          ),
          action: go ? { label: tx('✓ Bezahlt'), onClick: go } : undefined,
        };
      })}
      onItemClick={id => { const r = enrichedReservierungen.find(x => x.record_id === id); if (r) crud.reservierungen.openDetail(r); }}
      empty={{ text: tx('Heute ist nichts mehr zu kassieren.') }}
    />
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{contextLine}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href="#/intents/reservierung-erfassen"><IconPhonePlus size={16} className="shrink-0" />{tx('Telefonisch erfassen')}</a>
          </Button>
          <Button asChild variant="outline">
            <a href="#/intents/bezahlung-abhaken"><IconCash size={16} className="shrink-0" />{tx('Bezahlung abhaken')}</a>
          </Button>
          <Button asChild variant="outline">
            <a href="#/intents/reservierung-stornieren"><IconArmchair size={16} className="shrink-0" />{tx('Stornieren')}</a>
          </Button>
        </div>
      </div>
      <DashboardGrid variant="wide" hero={hero} kpis={evenings} aside={aside} primary={primary} />
      {crud.surfaces}
    </div>
  );
}
