import type { Reservierungen, Auffuehrungen, ReserviertePlaetze } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface ReservierungenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Reservierungen;
  /** N:1-Ziel „Auffuehrungen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  auffuehrungenList: Auffuehrungen[];
  /** Klick auf die Auffuehrungen-Relation → overlay.push auf dessen Detail. */
  onOpenAuffuehrungen?: (record: Auffuehrungen) => void;
  /** 1:N „Reservierte Plätze" (reservierung): VOLLE Liste — der Block filtert auf diesen Record. */
  reserviertePlaetzeList: ReserviertePlaetze[];
  /** Zeilen-Klick → overlay.push auf das ReserviertePlaetze-Detail (nie der Edit-Dialog). */
  onOpenReserviertePlaetze: (record: ReserviertePlaetze) => void;
  /** Kontextuelles „+": öffnet den ReserviertePlaetze-Dialog mit diesem Record vorgesetzt. */
  onAddReserviertePlaetze?: () => void;
}

export function ReservierungenDetails({
  record,
  auffuehrungenList,
  onOpenAuffuehrungen,
  reserviertePlaetzeList,
  onOpenReserviertePlaetze,
  onAddReserviertePlaetze,
}: ReservierungenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const auffuehrungTarget = auffuehrungenList.find(r => r.record_id === extractRecordId(record.fields.auffuehrung));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('reservierungen', 'besucher_nachname')} value={record.fields.besucher_nachname} format="text" />
        <RecordField label={fieldLabel('reservierungen', 'email')} value={record.fields.email} format="email" />
        <RecordField label={fieldLabel('reservierungen', 'telefon')} value={record.fields.telefon} format="text" />
        <RecordField label={fieldLabel('reservierungen', 'reservierungscode')} value={record.fields.reservierungscode} format="text" />
        <RecordField label={fieldLabel('reservierungen', 'anzahl_plaetze')} value={record.fields.anzahl_plaetze} format="text" />
        <RecordField label={fieldLabel('reservierungen', 'gesamtpreis')} value={record.fields.gesamtpreis} format="text" />
        <RecordField label={fieldLabel('reservierungen', 'freunde')} value={record.fields.freunde} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('reservierungen', 'status')} value={record.fields.status} format="pill" />
        <RecordField label={fieldLabel('reservierungen', 'bezahlt_am')} value={record.fields.bezahlt_am} format="datetime" />
        <RecordField label={fieldLabel('reservierungen', 'reserviert_am')} value={record.fields.reserviert_am} format="datetime" />
        <RecordField label={fieldLabel('reservierungen', 'besucher_vorname')} value={record.fields.besucher_vorname} format="text" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={1}>
        <RecordRelation
          label={fieldLabel('reservierungen', 'auffuehrung')}
          name={auffuehrungTarget ? (displayNameOf('auffuehrungen', auffuehrungTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={undefined}
          onClick={auffuehrungTarget && onOpenAuffuehrungen ? () => onOpenAuffuehrungen!(auffuehrungTarget!) : undefined}
        />
      </RecordSection>

      <SatelliteSection
        title={appLabel('reservierte_plaetze')}
        items={reserviertePlaetzeList.filter(r => extractRecordId(r.fields.reservierung) === record.record_id)}
        map={r => ({ name: displayNameOf('reservierte_plaetze', r.fields as Record<string, unknown>) || appLabel('reservierte_plaetze'), meta: undefined })}
        onOpen={onOpenReserviertePlaetze}
        onAdd={onAddReserviertePlaetze}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.RESERVIERUNGEN} recordId={record.record_id} readOnly={!perms.canWrite('reservierungen')} />
    </>
  );
}
