import type { ReserviertePlaetze, Reservierungen, Auffuehrungen, Saalplan } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface ReserviertePlaetzeDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: ReserviertePlaetze;
  /** N:1-Ziel „Reservierungen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  reservierungenList: Reservierungen[];
  /** Klick auf die Reservierungen-Relation → overlay.push auf dessen Detail. */
  onOpenReservierungen?: (record: Reservierungen) => void;
  /** N:1-Ziel „Auffuehrungen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  auffuehrungenList: Auffuehrungen[];
  /** Klick auf die Auffuehrungen-Relation → overlay.push auf dessen Detail. */
  onOpenAuffuehrungen?: (record: Auffuehrungen) => void;
  /** N:1-Ziel „Saalplan": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  saalplanList: Saalplan[];
  /** Klick auf die Saalplan-Relation → overlay.push auf dessen Detail. */
  onOpenSaalplan?: (record: Saalplan) => void;
}

export function ReserviertePlaetzeDetails({
  record,
  reservierungenList,
  onOpenReservierungen,
  auffuehrungenList,
  onOpenAuffuehrungen,
  saalplanList,
  onOpenSaalplan,
}: ReserviertePlaetzeDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const reservierungTarget = reservierungenList.find(r => r.record_id === extractRecordId(record.fields.reservierung));
  const auffuehrungTarget = auffuehrungenList.find(r => r.record_id === extractRecordId(record.fields.auffuehrung));
  const sitzplatzTarget = saalplanList.find(r => r.record_id === extractRecordId(record.fields.sitzplatz));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('reservierte_plaetze', 'ticketart')} value={record.fields.ticketart} format="pill" />
        <RecordField label={fieldLabel('reservierte_plaetze', 'einzelpreis')} value={record.fields.einzelpreis} format="text" />
        <RecordField label={fieldLabel('reservierte_plaetze', 'status')} value={record.fields.status} format="pill" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={2}>
        <RecordRelation
          label={fieldLabel('reservierte_plaetze', 'reservierung')}
          name={reservierungTarget ? (displayNameOf('reservierungen', reservierungTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[reservierungTarget?.fields.email, reservierungTarget?.fields.telefon].filter(Boolean).join(' · ') || undefined}
          onClick={reservierungTarget && onOpenReservierungen ? () => onOpenReservierungen!(reservierungTarget!) : undefined}
        />
        <RecordRelation
          label={fieldLabel('reservierte_plaetze', 'auffuehrung')}
          name={auffuehrungTarget ? (displayNameOf('auffuehrungen', auffuehrungTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={undefined}
          onClick={auffuehrungTarget && onOpenAuffuehrungen ? () => onOpenAuffuehrungen!(auffuehrungTarget!) : undefined}
        />
        <RecordRelation
          label={fieldLabel('reservierte_plaetze', 'sitzplatz')}
          name={sitzplatzTarget ? (displayNameOf('saalplan', sitzplatzTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[sitzplatzTarget?.fields.reihe, sitzplatzTarget?.fields.bereich].filter(Boolean).join(' · ') || undefined}
          onClick={sitzplatzTarget && onOpenSaalplan ? () => onOpenSaalplan!(sitzplatzTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.RESERVIERTE_PLAETZE} recordId={record.record_id} readOnly={!perms.canWrite('reservierte_plaetze')} />
    </>
  );
}
