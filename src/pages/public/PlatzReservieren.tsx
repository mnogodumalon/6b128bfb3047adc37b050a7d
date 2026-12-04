import { useEffect, useMemo, useRef, useState } from 'react';
import { PublicShell } from '@/components/PublicShell';
import {
  loadPublicPagesConfig, prepareChallenge,
  type PublicPagesConfig, type PublicPageConfig,
} from '@/lib/publicClient';
import {
  ENTITIES, fieldNumber, fieldRef, fieldText, newRecordKey, optionsOf, rememberSubmission,
  useJourneySubmit, useLiveList, useStepForm,
  type JourneyRecord, type PlanStep, type SummaryItem,
} from '@/lib/journey';
import { createPublicPort } from '@/lib/journey/publicPort';
import { tx } from '@/i18n';
import { IntentWizardShell } from '@/components/blocks/IntentWizardShell';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { ChoiceGroup } from '@/components/blocks/ChoiceGroup';
import { Bound } from '@/components/blocks/Bound';
import { LoadProblem } from '@/components/blocks/LoadProblem';

const SLUG = 'platz-reservieren';
const MAX_SEATS = 8;

interface Pick { id: string; ticketart: string }

const money = (n: number) => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });

export default function PlatzReservieren() {
  const [cfg, setCfg] = useState<PublicPagesConfig | null>(null);
  const [page, setPage] = useState<PublicPageConfig | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPublicPagesConfig(SLUG)
      .then(c => {
        setCfg(c);
        setPage(c?.pages[SLUG] ?? null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading || !cfg || !page) {
    return <PublicShell loading={loading} unavailable={!loading} />;
  }
  return <Reservieren cfg={cfg} page={page} />;
}

function Reservieren({ cfg, page }: { cfg: PublicPagesConfig; page: PublicPageConfig }) {
  const port = useMemo(() => createPublicPort(cfg, page), [cfg, page]);
  const shows = useLiveList(port, 'auffuehrungen', { intervalMs: 0, list: { limit: 100 } });
  const plan = useLiveList(port, 'saalplan', { intervalMs: 0, list: { limit: 500 } });
  const taken = useLiveList(port, 'reservierte_plaetze', { list: { limit: 500 } });

  const [step, setStep] = useState(1);
  const [picked, setPicked] = useState<Pick[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const key = useRef(newRecordKey());

  const res = useStepForm('reservierungen', {
    fields: ['auffuehrung', 'besucher_vorname', 'besucher_nachname', 'email', 'telefon', 'freunde'],
    required: { auffuehrung: true, besucher_vorname: true, besucher_nachname: true, email: true, telefon: true, freunde: false },
    steps: { auffuehrung: 1, besucher_vorname: 3, besucher_nachname: 3, email: 3, telefon: 3, freunde: 3 },
    autoComplete: true,
  });

  const showId = (res.get('auffuehrung') as string | null) || null;
  const show = shows.records.find(r => r.id === showId) ?? null;
  const priceErw = show ? fieldNumber(show, 'preis_erwachsene') ?? 0 : 0;
  const priceErm = show ? fieldNumber(show, 'preis_ermaessigt') ?? 0 : 0;
  const priceOf = (t: string) => (t === 'ermaessigt' ? priceErm : priceErw);
  const total = picked.reduce((s, p) => s + priceOf(p.ticketart), 0);
  const ticketOptions = optionsOf('reservierte_plaetze', 'ticketart');
  const ticketLabel = (k: string) => ticketOptions.find(o => o.key === k)?.label ?? k;

  const takenByShow = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const r of taken.records) {
      const a = fieldRef(r, 'auffuehrung');
      const s = fieldRef(r, 'sitzplatz');
      if (!a || !s) continue;
      if (!m.has(a)) m.set(a, new Set());
      m.get(a)!.add(s);
    }
    return m;
  }, [taken.records]);
  const takenSeats = (showId && takenByShow.get(showId)) || new Set<string>();
  const freeOf = (r: JourneyRecord) =>
    Math.max(0, (fieldNumber(r, 'anzahl_plaetze') ?? 0) - (takenByShow.get(r.id)?.size ?? 0));

  const seatById = useMemo(() => new Map(plan.records.map(r => [r.id, r])), [plan.records]);
  const rows = useMemo(() => {
    const g = new Map<string, JourneyRecord[]>();
    for (const r of plan.records) {
      const k = fieldText(r, 'reihe');
      if (!g.has(k)) g.set(k, []);
      g.get(k)!.push(r);
    }
    const num = (r: JourneyRecord, f: string) => fieldNumber(r, f) ?? 0;
    return [...g.entries()]
      .map(([reihe, seats]) => ({
        reihe,
        zeile: Math.min(...seats.map(s => fieldNumber(s, 'zeile') ?? 9999)),
        seats: [...seats].sort((a, b) => (num(a, 'spalte') || num(a, 'platznummer')) - (num(b, 'spalte') || num(b, 'platznummer'))),
      }))
      .sort((a, b) => a.zeile - b.zeile || a.reihe.localeCompare(b.reihe, 'de', { numeric: true }));
  }, [plan.records]);
  const maxCol = Math.max(1, ...plan.records.map(r => fieldNumber(r, 'spalte') ?? 0), ...rows.map(r => r.seats.length));

  useEffect(() => {
    if (step >= 2) prepareChallenge(cfg, page, 'POST', `/apps/${ENTITIES.reservierungen.appId}/records`);
  }, [step, cfg, page]);
  useEffect(() => {
    if (step >= 3 && (!showId || picked.length === 0)) setStep(showId ? 2 : 1);
  }, [step, showId, picked.length]);

  const planSteps: PlanStep[] = [
    {
      key: 'res', entity: 'reservierungen', form: res, primary: true,
      values: () => ({ reservierungscode: key.current, anzahl_plaetze: picked.length, gesamtpreis: total }),
    },
    ...picked.map((p, i): PlanStep => ({
      key: `platz${i}`, entity: 'reservierte_plaetze', needs: ['res'], link: { reservierung: 'res' },
      values: { auffuehrung: showId ?? '', sitzplatz: p.id, ticketart: p.ticketart },
    })),
  ];
  const submit = useJourneySubmit(port, planSteps, {
    draftKey: SLUG,
    check: async () => {
      if (picked.length > MAX_SEATS) return tx`Du kannst höchstens ${MAX_SEATS} Plätze reservieren.`;
      const rowsNow = await port.list('reservierte_plaetze', { limit: 500 });
      const gone = picked.filter(p => rowsNow.some(r => fieldRef(r, 'auffuehrung') === showId && fieldRef(r, 'sitzplatz') === p.id));
      if (gone.length > 0) {
        void taken.reload();
        setPicked(cur => cur.filter(p => !gone.some(g => g.id === p.id)));
        setStep(2);
        return tx`Mindestens ein Platz wurde gerade vergeben. Bitte wähle den Saalplan noch einmal.`;
      }
      return null;
    },
    onSuccess: result => {
      const r = result.records.res;
      if (r) rememberSubmission('reservierungen', [r.id], key.current);
      void taken.reload();
    },
  });

  const restart = () => {
    submit.reset();
    res.reset();
    setPicked([]);
    setNote(null);
    setStep(1);
    key.current = newRecordKey();
    void taken.reload();
  };

  const chooseShow = (r: JourneyRecord) => {
    if (r.id !== showId) setPicked([]);
    res.set('auffuehrung', r.id, fieldText(r, 'titel'));
    setNote(null);
    setStep(2);
  };

  const toggleSeat = (id: string) => {
    setNote(null);
    if (picked.some(p => p.id === id)) {
      setPicked(cur => cur.filter(p => p.id !== id));
      return;
    }
    if (picked.length >= MAX_SEATS) {
      setNote(tx`Du kannst höchstens ${MAX_SEATS} Plätze auf einmal reservieren.`);
      return;
    }
    setPicked(cur => [...cur, { id, ticketart: 'erwachsene' }]);
  };
  const setTicket = (id: string, ticketart: string) =>
    setPicked(cur => cur.map(p => (p.id === id ? { ...p, ticketart } : p)));

  if (submit.result) {
    return (
      <PublicShell title={tx('Plätze reservieren')}>
        <div data-journey-success="">
          <SuccessStep
            result={submit.result}
            title={tx('Deine Reservierung ist eingegangen')}
            verb="created"
            facts={[
              { label: tx('Aufführung'), value: show ? fieldText(show, 'titel') : '—' },
              { label: tx('Plätze'), value: picked.map(p => seatById.get(p.id)).map(s => (s ? fieldText(s, 'bezeichnung') : '')).join(', ') },
              { label: tx('Gesamtpreis (voraussichtlich)'), value: money(total) },
            ]}
            whatHappensNext={tx('Der Reservierungscode oben gehört zu deiner Reservierung — nenne ihn an der Abendkasse. Bezahlt wird dort vor der Vorstellung.')}
            next={[{ label: tx('Weitere Reservierung'), onClick: restart }]}
          />
        </div>
      </PublicShell>
    );
  }

  if (!shows.loaded && shows.error) {
    return <PublicShell title={tx('Plätze reservieren')}><LoadProblem onRetry={shows.reload} /></PublicShell>;
  }

  const STEPS = [
    { label: tx('Aufführung') },
    { label: tx('Plätze') },
    { label: tx('Kontakt') },
    { label: tx('Prüfen') },
  ];

  const summaryItems: SummaryItem[] = [
    ...picked.map(p => ({
      key: `seat-${p.id}`,
      label: tx`Platz ${fieldText(seatById.get(p.id) ?? ({ fields: {} } as JourneyRecord), 'bezeichnung')}`,
      value: `${ticketLabel(p.ticketart)} · ${money(priceOf(p.ticketart))}`,
      step: 2,
    })),
    { key: 'total', label: tx('Gesamtpreis (voraussichtlich)'), value: money(total) },
  ];

  return (
    <PublicShell title={tx('Plätze reservieren')} description={tx('Wähle deine Aufführung und deine Plätze. Bezahlt wird an der Abendkasse.')}>
      <IntentWizardShell steps={STEPS} currentStep={step} onStepChange={setStep} back={false} forms={[res]} draftKey={SLUG}>
        {step === 1 && (
          <>
            {shows.records.length === 0 && (
              <p className="text-sm text-muted-foreground">{tx('Aktuell ist keine Aufführung im Vorverkauf.')}</p>
            )}
            <div className="space-y-3">
              {shows.records.map(r => {
                const free = freeOf(r);
                const active = r.id === showId;
                return (
                  <button
                    className="min-h-11 w-full rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
                    key={r.id}
                    type="button"
                    disabled={free === 0}
                    onClick={() => chooseShow(r)}
                    aria-pressed={active}
                  >
                    <div className="font-semibold">{fieldText(r, 'titel')}</div>
                    <div className="text-sm text-muted-foreground">{fieldText(r, 'beginn')}</div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      <span className={free === 0 ? 'font-medium text-red-600' : 'font-medium text-emerald-700'}>
                        {free === 0 ? tx('Ausverkauft') : tx`${free} freie Plätze`}
                      </span>
                      <span>{tx('Erwachsene')} {money(fieldNumber(r, 'preis_erwachsene') ?? 0)}</span>
                      <span>{tx('ermäßigt')} {money(fieldNumber(r, 'preis_ermaessigt') ?? 0)}</span>
                    </div>
                    {fieldText(r, 'hinweis') && <p className="mt-2 text-sm text-muted-foreground">{fieldText(r, 'hinweis')}</p>}
                  </button>
                );
              })}
            </div>
            <StepNav hideBack nextDisabled={!showId} onNext={() => (showId ? true : tx('Bitte wähle eine Aufführung.'))} nextStepLabel={tx('Plätze')} />
          </>
        )}

        {step === 2 && (
          <>
            {show && (
              <p className="text-sm">
                <span className="font-semibold">{fieldText(show, 'titel')}</span>{' · '}
                <span className="text-muted-foreground">{fieldText(show, 'beginn')}</span>
              </p>
            )}
            {!plan.loaded && plan.error && <LoadProblem onRetry={plan.reload} />}
            <div className="overflow-x-auto rounded-xl border bg-card p-3">
              <div className="mb-3 rounded-md bg-muted py-1 text-center text-xs font-medium uppercase tracking-wide text-muted-foreground">{tx('Bühne')}</div>
              <div className="space-y-1.5" style={{ minWidth: `${maxCol * 3.1 + 3}rem` }}>
                {rows.map(row => (
                  <div key={row.reihe} className="flex items-center gap-2">
                    <span className="w-10 shrink-0 text-xs text-muted-foreground">{row.reihe}</span>
                    <div className="grid flex-1 gap-1.5" style={{ gridTemplateColumns: `repeat(${maxCol}, minmax(2.75rem, 1fr))` }}>
                      {row.seats.map(seat => {
                        const isTaken = takenSeats.has(seat.id);
                        const isPicked = picked.some(p => p.id === seat.id);
                        const col = fieldNumber(seat, 'spalte');
                        const seatName = fieldText(seat, 'bezeichnung');
                        const seatLabel = isTaken ? `${seatName} – ${tx('belegt')}` : seatName;
                        return (
                          <button
                    className="min-h-11 min-w-11 rounded-md border bg-card text-sm font-medium transition-colors hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:line-through disabled:opacity-60"
                            key={seat.id}
                            type="button"
                            disabled={isTaken}
                            aria-pressed={isPicked}
                            aria-label={seatLabel}
                            onClick={() => toggleSeat(seat.id)}
                            style={col ? { gridColumn: col } : undefined}
                          >
                            {fieldNumber(seat, 'platznummer') ?? fieldText(seat, 'bezeichnung')}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span><span className="mr-1 inline-block h-3 w-3 rounded-sm border bg-card align-middle" />{tx('frei')}</span>
              <span><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-primary align-middle" />{tx('gewählt')}</span>
              <span><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-muted align-middle" />{tx('belegt')}</span>
            </div>
            {note && <p role="alert" className="text-sm text-red-600">{note}</p>}

            {picked.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">{tx`${picked.length} von ${MAX_SEATS} Plätzen gewählt`}</p>
                {picked.map(p => {
                  const seat = seatById.get(p.id);
                  return (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
                      <div className="min-w-0">
                        <div className="font-medium">{seat ? fieldText(seat, 'bezeichnung') : ''}</div>
                        <div className="text-sm text-muted-foreground">{money(priceOf(p.ticketart))}</div>
                      </div>
                      <ChoiceGroup
                        id={`ticket-${p.id}`}
                        value={p.ticketart}
                        onChange={k => k && setTicket(p.id, k)}
                        options={ticketOptions}
                      />
                    </div>
                  );
                })}
                <p className="text-right font-semibold">{tx('Gesamtpreis (voraussichtlich)')}: {money(total)}</p>
              </div>
            )}
            <StepNav
              onBack={() => setStep(1)}
              onNext={() => (picked.length > 0 ? true : tx('Bitte wähle mindestens einen freien Platz.'))}
              nextStepLabel={tx('Kontakt')}
            />
          </>
        )}

        {step === 3 && (
          <>
            <Bound form={res} name="besucher_vorname" />
            <Bound form={res} name="besucher_nachname" />
            <Bound form={res} name="email" />
            <Bound form={res} name="telefon" />
            <Bound form={res} name="freunde" hint={tx('Mit wem möchtest du sitzen? Namen oder Reservierungscodes.')} />
            <StepNav
              onBack={() => setStep(2)}
              onNext={() => res.validate(['besucher_vorname', 'besucher_nachname', 'email', 'telefon'])}
              nextStepLabel={tx('Prüfen')}
            />
          </>
        )}

        {step === 4 && !submit.done && (
          <>
            <SummaryStep
              forms={[res]}
              submit={submit}
              items={summaryItems}
              whatHappensNext={tx('Du erhältst einen Reservierungscode. Bezahlt wird an der Abendkasse.')}
            />
            <StepNav onBack={() => setStep(3)} hideBack={false} nextDisabled nextLabel={tx('Reservieren')} />
          </>
        )}
      </IntentWizardShell>
    </PublicShell>
  );
}
