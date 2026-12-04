import type { Saalplan, ReserviertePlaetze } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface SaalplanDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Saalplan;
  /** 1:N „Reservierte Plätze" (sitzplatz): VOLLE Liste — der Block filtert auf diesen Record. */
  reserviertePlaetzeList: ReserviertePlaetze[];
  /** Zeilen-Klick → overlay.push auf das ReserviertePlaetze-Detail (nie der Edit-Dialog). */
  onOpenReserviertePlaetze: (record: ReserviertePlaetze) => void;
  /** Kontextuelles „+": öffnet den ReserviertePlaetze-Dialog mit diesem Record vorgesetzt. */
  onAddReserviertePlaetze?: () => void;
}

export function SaalplanDetails({
  record,
  reserviertePlaetzeList,
  onOpenReserviertePlaetze,
  onAddReserviertePlaetze,
}: SaalplanDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('saalplan', 'reihe')} value={record.fields.reihe} format="text" />
        <RecordField label={fieldLabel('saalplan', 'platznummer')} value={record.fields.platznummer} format="text" />
        <RecordField label={fieldLabel('saalplan', 'bezeichnung')} value={record.fields.bezeichnung} format="text" />
        <RecordField label={fieldLabel('saalplan', 'spalte')} value={record.fields.spalte} format="text" />
        <RecordField label={fieldLabel('saalplan', 'zeile')} value={record.fields.zeile} format="text" />
        <RecordField label={fieldLabel('saalplan', 'bereich')} value={record.fields.bereich} format="text" />
      </RecordSection>

      <SatelliteSection
        title={appLabel('reservierte_plaetze')}
        items={reserviertePlaetzeList.filter(r => extractRecordId(r.fields.sitzplatz) === record.record_id)}
        map={r => ({ name: displayNameOf('reservierte_plaetze', r.fields as Record<string, unknown>) || appLabel('reservierte_plaetze'), meta: undefined })}
        onOpen={onOpenReserviertePlaetze}
        onAdd={onAddReserviertePlaetze}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.SAALPLAN} recordId={record.record_id} readOnly={!perms.canWrite('saalplan')} />
    </>
  );
}
