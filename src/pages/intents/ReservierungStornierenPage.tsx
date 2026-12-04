/**
 * Reservierung stornieren — 3-Schritt-Wizard.
 * Steps: 1) Reservierung per Code oder Nachname wählen → 2) Aktive Plätze prüfen → 3) Prüfen & stornieren.
 * Reads: reservierungen, reservierte_plaetze. Writes: reservierungen.status, reservierte_plaetze.status (storniert).
 * Composes: IntentWizardShell, EntitySelectStep, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber, fieldLookup } from '@/lib/journey';
import { useReservierungStornierenFlow } from '@/lib/journey/flows/ReservierungStornieren';
import { tx } from '@/i18n';

export default function ReservierungStornierenPage() {
  const [step, setStep] = useState(1);
  const flow = useReservierungStornierenFlow({
    steps: { reservierungen: 1, reservierte_plaetze: 2 },
    items: {
      reservierungen: r => ({
        id: r.id,
        title: fieldText(r, 'reservierungscode'),
        subtitle: `${fieldText(r, 'besucher_vorname')} ${fieldText(r, 'besucher_nachname')}`.trim(),
        status: fieldLookup(r, 'status') ?? undefined,
        stats: [{ label: tx('Plätze'), value: fieldNumber(r, 'anzahl_plaetze') ?? 0 }],
      } as never),
      reservierte_plaetze: (p, ctx) => ({
        id: p.id,
        title: ctx.ref('sitzplatz') ?? tx('Platz'),
        subtitle: fieldLookup(p, 'ticketart')?.label,
        status: fieldLookup(p, 'status') ?? undefined,
        stats: [{ label: tx('Preis'), value: fieldNumber(p, 'einzelpreis') ?? 0 }],
      } as never),
    },
  });

  return (
    <IntentWizardShell
      title={tx('Reservierung stornieren')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine Reservierung stornieren, damit ihre Plätze wieder frei werden.'),
        needs: [tx('Reservierungscode oder Nachname')],
      }}
    >
      <WizardStep label={tx('Reservierung')} description={tx('Suche die Reservierung per Code oder Nachname.')}>
        <EntitySelectStep
          {...flow.picks.reservierungen.select}
          {...flow.pick('reservierungen')}
          searchPlaceholder={tx('Code oder Nachname …')}
        />
      </WizardStep>
      <WizardStep
        label={tx('Plätze')}
        description={tx('Prüfe die aktiven Plätze, die mit der Stornierung frei werden.')}
        needs={['reservierungen']}
      >
        <EntitySelectStep {...flow.picks.reservierte_plaetze.select} {...flow.pick('reservierte_plaetze')} />
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'neuer_status', label: tx('Neuer Status'), value: tx('Storniert') }]}
            whatHappensNext={tx('Die Reservierung und ihre Plätze werden storniert, die Plätze sind wieder frei.')}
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
            { label: tx('Reservierung erfassen'), href: '#/intents/reservierung-erfassen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
