/**
 * Reservierung erfassen — 4-Schritt-Wizard für telefonische Reservierungen.
 * Steps: 1) Aufführung wählen → 2) Besucherdaten → 3) Sitzplätze (max. 8) mit Ticketart → 4) Prüfen & anlegen.
 * Reads: auffuehrungen, saalplan. Writes: reservierungen, reservierte_plaetze (via useReservierungErfassenFlow).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, Field, ListEntries, StepNav, SummaryStep, SuccessStep.
 */
import { useRef, useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { Field } from '@/components/blocks/Field';
import { ListEntries } from '@/components/blocks/ListEntries';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber, fieldLookup, fieldDate } from '@/lib/journey';
import { useReservierungErfassenFlow } from '@/lib/journey/flows/ReservierungErfassen';
import { formatCurrency } from '@/lib/formatters';
import { tx } from '@/i18n';

const MAX_PLAETZE = 8;

export default function ReservierungErfassenPage() {
  const [step, setStep] = useState(1);
  const countRef = useRef(0);

  const flow = useReservierungErfassenFlow({
    steps: {
      auffuehrung: 1,
      besucher_vorname: 2, besucher_nachname: 2, email: 2, telefon: 2, freunde: 2, reservierungscode: 2,
      sitzplatz: 3, ticketart: 3,
    },
    items: {
      auffuehrung: r => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: fieldDate(r, 'beginn') ?? undefined,
      }),
      sitzplatz: r => ({
        id: r.id,
        title: fieldText(r, 'bezeichnung'),
        subtitle: [fieldText(r, 'reihe'), fieldText(r, 'bereich')].filter(Boolean).join(' · '),
      }),
    },
    where: {
      auffuehrung: r => fieldLookup(r, 'status')?.key === 'vorverkauf_offen',
    },
    compute: { anzahl_plaetze: () => countRef.current },
    check: () => (countRef.current > MAX_PLAETZE ? tx('Es sind höchstens 8 Plätze je Reservierung möglich.') : null),
  });

  const plaetze = flow.lists.reservierte_plaetze;
  countRef.current = plaetze.count;

  const auffuehrungPick = flow.pick('auffuehrung');
  const auffuehrungRecord = auffuehrungPick.selectedId
    ? flow.picks.auffuehrung.recordOf(auffuehrungPick.selectedId)
    : undefined;
  const preisErwachsene = auffuehrungRecord ? fieldNumber(auffuehrungRecord, 'preis_erwachsene') ?? 0 : 0;
  const preisErmaessigt = auffuehrungRecord ? fieldNumber(auffuehrungRecord, 'preis_ermaessigt') ?? 0 : 0;

  const entries = plaetze.entries as unknown as { id: string; values: Record<string, unknown> }[];
  const total = entries.reduce(
    (sum, e) => sum + (e.values.ticketart === 'ermaessigt' ? preisErmaessigt : preisErwachsene),
    0,
  );

  const pickAuffuehrung = (id: string) => {
    auffuehrungPick.onSelect(id);
    flow.forms.reservierte_plaetze.set('auffuehrung', id, flow.picks.auffuehrung.labelOf(id) ?? '');
    setStep(2);
  };

  return (
    <IntentWizardShell
      title={tx('Reservierung erfassen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine telefonische Reservierung mit Sitzplätzen für Anrufer anlegen.'),
        needs: [tx('Name und Kontaktdaten'), tx('Gewünschte Aufführung'), tx('Reservierungscode')],
      }}
    >
      <WizardStep label={tx('Aufführung')} description={tx('Für welche Aufführung mit offenem Vorverkauf ruft jemand an?')}>
        <EntitySelectStep
          {...flow.picks.auffuehrung.select}
          {...auffuehrungPick}
          onSelect={pickAuffuehrung}
          searchPlaceholder={tx('Titel der Aufführung …')}
        />
      </WizardStep>

      <WizardStep label={tx('Besucher')} description={tx('Wer reserviert? Name, Kontakt und Reservierungscode eintragen.')} needs={['auffuehrung']}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Bound form={flow.forms.reservierungen} name="besucher_vorname" />
            <Bound form={flow.forms.reservierungen} name="besucher_nachname" />
            <Bound form={flow.forms.reservierungen} name="email" />
            <Bound form={flow.forms.reservierungen} name="telefon" />
          </div>
          <Bound form={flow.forms.reservierungen} name="freunde" rows={2} />
          <Bound form={flow.forms.reservierungen} name="reservierungscode" />
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Sitzplätze')}
          />
        </div>
      </WizardStep>

      <WizardStep
        label={tx('Sitzplätze')}
        description={tx('Bis zu 8 Plätze wählen und je Platz Erwachsene oder ermäßigt festlegen.')}
        needs={['auffuehrung']}
      >
        <div className="space-y-4">
          <ListEntries list={plaetze}>
            <Field form={flow.forms.reservierte_plaetze} name="sitzplatz">
              <EntitySelectStep {...flow.picks.sitzplatz.select} {...flow.pick('sitzplatz')} searchPlaceholder={tx('Platz suchen …')} />
            </Field>
            <Bound form={flow.forms.reservierte_plaetze} name="ticketart" />
          </ListEntries>

          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                {tx`${plaetze.count} von ${MAX_PLAETZE} Plätzen gewählt`}
              </p>
              <p className="text-lg font-semibold text-foreground">{formatCurrency(total)}</p>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {tx`Erwachsene ${formatCurrency(preisErwachsene)} · ermäßigt ${formatCurrency(preisErmaessigt)} je Platz`}
            </p>
            {plaetze.count > MAX_PLAETZE && (
              <p className="mt-2 text-xs text-destructive">{tx('Es sind höchstens 8 Plätze je Reservierung möglich.')}</p>
            )}
          </div>

          <StepNav
            onBack={() => setStep(2)}
            onNext={() => {
              if (plaetze.count > MAX_PLAETZE) return tx('Es sind höchstens 8 Plätze je Reservierung möglich.');
              return flow.validateStep(3);
            }}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[
              { key: 'plaetze_anzahl', label: tx('Anzahl Plätze'), value: String(plaetze.count) },
              { key: 'plaetze_preis', label: tx('Gesamtpreis'), value: formatCurrency(total) },
            ]}
            whatHappensNext={tx('Die Reservierung wird mit allen gewählten Plätzen angelegt. Der Gesamtpreis wird automatisch aus den Einzelpreisen berechnet.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Weitere Reservierung erfassen') },
            { label: tx('Bezahlung abhaken'), href: '#/intents/bezahlung-abhaken' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
          whatHappensNext={tx('Bei Zahlung an der Abendkasse nutze den Ablauf „Bezahlung abhaken“.')}
        />
      )}
    </IntentWizardShell>
  );
}
