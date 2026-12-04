/**
 * Bezahlung abhaken — 3-Schritt-Wizard für die Abendkasse.
 * Steps: 1) Reservierung per Code oder Nachname wählen → 2) Plätze und Gesamtpreis prüfen → 3) Als bezahlt abhaken.
 * Reads: reservierungen. Writes: reservierungen (status=bezahlt, bezahlt_am=jetzt, via useBezahlungAbhakenFlow).
 * Composes: IntentWizardShell, EntitySelectStep, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IconTicket, IconUsers, IconCurrencyEuro } from '@tabler/icons-react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber, fieldLookup } from '@/lib/journey';
import { useBezahlungAbhakenFlow } from '@/lib/journey/flows/BezahlungAbhaken';
import { formatCurrency } from '@/lib/formatters';
import { tx } from '@/i18n';

export default function BezahlungAbhakenPage() {
  const [step, setStep] = useState(1);
  const flow = useBezahlungAbhakenFlow({
    steps: { reservierungen: 1 },
    items: {
      reservierungen: (r, ctx) => {
        const name = `${fieldText(r, 'besucher_vorname')} ${fieldText(r, 'besucher_nachname')}`.trim();
        const status = fieldLookup(r, 'status');
        return {
          id: r.id,
          title: `${fieldText(r, 'reservierungscode')} — ${name}`,
          subtitle: ctx.ref('auffuehrung'),
          status: status ?? undefined,
          stats: [
            { label: tx('Plätze'), value: fieldNumber(r, 'anzahl_plaetze') ?? '—' },
            { label: tx('Preis'), value: formatCurrency(fieldNumber(r, 'gesamtpreis') ?? 0) },
          ],
        };
      },
    },
  });

  const pick = flow.pick('reservierungen');
  const record = pick.selectedId ? flow.picks.reservierungen.recordOf(pick.selectedId) : undefined;
  const status = record ? fieldLookup(record, 'status') : null;

  return (
    <IntentWizardShell
      title={tx('Bezahlung abhaken')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Reservierung an der Abendkasse finden und als bezahlt markieren.'),
        needs: [tx('Reservierungscode oder Nachname des Besuchers')],
      }}
    >
      <WizardStep label={tx('Reservierung')} description={tx('Suche per Reservierungscode oder Nachname.')}>
        <EntitySelectStep
          {...flow.picks.reservierungen.select}
          {...pick}
          searchPlaceholder={tx('Reservierungscode oder Nachname …')}
        />
      </WizardStep>

      <WizardStep label={tx('Prüfen')} heading={tx('Plätze und Gesamtpreis prüfen')} description={tx('Stimmt der Betrag, den der Besucher zahlt?')}>
        {record ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-lg overflow-hidden space-y-4">
              <div className="flex items-center gap-2 min-w-0">
                <IconTicket size={20} className="shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="font-semibold truncate">{fieldText(record, 'reservierungscode')}</p>
                  <p className="text-sm text-muted-foreground truncate">
                    {`${fieldText(record, 'besucher_vorname')} ${fieldText(record, 'besucher_nachname')}`.trim()}
                    {flow.picks.reservierungen.refLabel(record, 'auffuehrung') ? ` · ${flow.picks.reservierungen.refLabel(record, 'auffuehrung')}` : ''}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-muted p-4">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <IconUsers size={16} className="shrink-0" />
                    {tx('Plätze')}
                  </div>
                  <p className="text-3xl font-bold">{fieldNumber(record, 'anzahl_plaetze') ?? '—'}</p>
                </div>
                <div className="rounded-xl bg-muted p-4">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <IconCurrencyEuro size={16} className="shrink-0" />
                    {tx('Gesamtpreis')}
                  </div>
                  <p className="text-3xl font-bold">{formatCurrency(fieldNumber(record, 'gesamtpreis') ?? 0)}</p>
                </div>
              </div>
              {status && status.key !== 'reserviert' && (
                <p className="rounded-xl bg-amber-100 text-amber-800 px-3 py-2 text-sm">
                  {tx`Achtung: Diese Reservierung hat den Status „${status.label}“.`}
                </p>
              )}
            </div>
            <StepNav
              onBack={() => setStep(1)}
              onNext={() => flow.validateStep(2)}
              nextStepLabel={tx('Abhaken')}
            />
          </div>
        ) : (
          <StepNav onBack={() => setStep(1)} nextDisabled>
            {tx('Dieser Schritt braucht die Auswahl aus Schritt 1.')}
          </StepNav>
        )}
      </WizardStep>

      <WizardStep label={tx('Abhaken')} description={tx('Bezahlung bestätigen — Zeitpunkt wird automatisch gesetzt.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[
              { key: 'neuer_status', label: tx('Neuer Status'), value: tx('Bezahlt') },
              { key: 'bezahlt_jetzt', label: tx('Bezahlt am'), value: tx('Jetzt') },
            ]}
            whatHappensNext={tx('Die Reservierung gilt sofort als bezahlt.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          next={[
            { label: tx('Nächste Bezahlung abhaken'), onClick: () => { flow.reset(); setStep(1); } },
            { label: tx('Reservierung erfassen'), href: '#/intents/reservierung-erfassen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
