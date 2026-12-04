/**
 * EntityCrud — pre-generated CRUD + overlay plumbing for the dashboard.
 * Compose it; NEVER re-roll dialog state, submit handlers, an overlay stack
 * or a RecordOverlayHost in the page — this file owns all of it.
 *
 * API at a glance:
 *   const data = useDashboardData();
 *   const crud = useEntityCrud(data, {
 *     // optional — the ONE semantic slot on the overlay: the record's next
 *     // workflow step. Return undefined for types without one.
 *     footer: (top) => top.type === 'auffuehrungen'
 *       ? { label: …, onClick: () => … }
 *       : undefined,
 *   });
 *
 *   `top.type` is the SAME camelCase key as `crud.<entity>` — one spelling
 *   per entity, everywhere in this API.
 *   …
 *   crud.auffuehrungen.openCreate({ …defaults })   // create dialog, prefilled — defaults are
 *                                       // shape-tolerant: bare lookup keys / record ids are fine
 *   crud.auffuehrungen.openEdit(record)            // edit dialog (recordId + defaults wired)
 *   crud.auffuehrungen.openDetail(record)          // record overlay — pass the RAW record,
 *                                       // enrichment is resolved inside
 *   crud.overlay                         // RecordOverlayStack<OverlayItem> for drills:
 *                                       // push / pop / replace / close
 *   crud.enriched.auffuehrungen              // the display-ready array for EVERY entity —
 *                                       // Enriched* where relations exist, the raw array
 *                                       // otherwise. Reuse these; never call enrich*()
 *                                       // in the page, and never guess which entity has
 *                                       // one: they all do.
 *   {crud.surfaces}                      // render ONCE at the end of the page JSX:
 *                                       // all entity dialogs + the overlay host
 *
 * Built in (do NOT re-implement): optimistic update + Rückgängig counter-write
 * on edit, fetchAll-on-error, edit-from-overlay, and per-entity overlay bodies
 * (RecordHeader + <{Entity}Details> with every relation reachable and the
 * contextual "+" prefilled; list-field back-references additionally get a
 * "choose existing" picker that links an EXISTING record — built in, do not
 * re-roll). Drag writes (onEventDrop/onCardMove) stay YOURS:
 * optimistic setter first, PATCH in background, undoToast with counter-write.
 *
 * Overlay content per entity (the host renders these — you never compose
 * Details blocks yourself):
 *   auffuehrungen: titel, beginn, anzahl_plaetze, preis_erwachsene, preis_ermaessigt, status, hinweis  ·  ← reservierungen (list + contextual +) · ← reservierte_plaetze (list + contextual +)
 *   saalplan: reihe, platznummer, bezeichnung, spalte, zeile, bereich  ·  ← reservierte_plaetze (list + contextual +)
 *   reservierungen: besucher_nachname, email, telefon, reservierungscode, anzahl_plaetze, gesamtpreis, freunde, status, …  ·  → auffuehrungen · ← reservierte_plaetze (list + contextual +)
 *   reservierte_plaetze: reservierung, auffuehrung, sitzplatz, ticketart, einzelpreis, status  ·  → reservierungen · → auffuehrungen · → saalplan
 */
import { useState, useMemo, type ReactNode } from 'react';
import type { Auffuehrungen, Saalplan, Reservierungen, ReserviertePlaetze } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { enrichReservierungen, enrichReserviertePlaetze } from '@/lib/enrich';
import type { EnrichedReservierungen, EnrichedReserviertePlaetze } from '@/types/enriched';
import { useDashboardData } from '@/hooks/useDashboardData';
import {
  useRecordOverlayStack, RecordOverlayHost, RecordHeader,
  type RecordOverlayStack,
} from '@/components/widgets/RecordView';
import { AuffuehrungenDialog, type AuffuehrungenDialogDefaults } from '@/components/dialogs/AuffuehrungenDialog';
import { AuffuehrungenDetails } from '@/components/details/AuffuehrungenDetails';
import { SaalplanDialog, type SaalplanDialogDefaults } from '@/components/dialogs/SaalplanDialog';
import { SaalplanDetails } from '@/components/details/SaalplanDetails';
import { ReservierungenDialog, type ReservierungenDialogDefaults } from '@/components/dialogs/ReservierungenDialog';
import { ReservierungenDetails } from '@/components/details/ReservierungenDetails';
import { ReserviertePlaetzeDialog, type ReserviertePlaetzeDialogDefaults } from '@/components/dialogs/ReserviertePlaetzeDialog';
import { ReserviertePlaetzeDetails } from '@/components/details/ReserviertePlaetzeDetails';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { t, appLabel } from '@/i18n';
import { undoToast } from '@/lib/polish';
import { usePermissions } from '@/lib/permissions';
import { toast } from 'sonner';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import { displayNameOf, displayPart } from '@/lib/journey/rules';
import { formatDate } from '@/lib/formatters';

// The overlay union — one branch per entity, `record` typed the way the data
// flows: Enriched* where enrichment exists, the raw record type otherwise.
// The host resolves enrichment itself; pages pass raw records everywhere.
export type OverlayItem =
  | { type: 'auffuehrungen'; record: Auffuehrungen }
  | { type: 'saalplan'; record: Saalplan }
  | { type: 'reservierungen'; record: EnrichedReservierungen }
  | { type: 'reserviertePlaetze'; record: EnrichedReserviertePlaetze };

/** The useDashboardData() return — pass it in, never re-fetch inside. */
export type EntityCrudData = ReturnType<typeof useDashboardData>;

export interface EntityCrudOptions {
  /** Per-type overlay footer — the record's next workflow step. */
  /** The action may return a sentence — the reason the step was NOT taken; the overlay shows it under the button. */
  footer?: (top: OverlayItem) => ReactNode | { label: ReactNode; onClick: () => void | string | Promise<void | string> } | undefined;
  placement?: 'side' | 'center';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface EntityCrudApi<TRecord, TDefaults> {
  /** Open the create dialog, optionally prefilled (shape-tolerant defaults). */
  openCreate: (defaults?: TDefaults) => void;
  /** Open the edit dialog for a record (recordId + defaults are wired). */
  openEdit: (record: TRecord) => void;
  /** Open the record overlay (raw record is fine — enrichment resolved inside). */
  openDetail: (record: TRecord) => void;
  /** May the signed-in user create/change records of this list? (the
   *  platform's rights — show a „+ Neu“ only when true; openCreate/openEdit
   *  refuse with a notice otherwise). */
  canWrite: boolean;
}

export interface EntityCrud {
  /** The overlay stack for drills: push / pop / replace / close. */
  overlay: RecordOverlayStack<OverlayItem>;
  /** Render ONCE at the end of the page JSX — all dialogs + the overlay host. */
  surfaces: ReactNode;
  auffuehrungen: EntityCrudApi<Auffuehrungen, AuffuehrungenDialogDefaults>;
  saalplan: EntityCrudApi<Saalplan, SaalplanDialogDefaults>;
  reservierungen: EntityCrudApi<Reservierungen, ReservierungenDialogDefaults>;
  reserviertePlaetze: EntityCrudApi<ReserviertePlaetze, ReserviertePlaetzeDialogDefaults>;
  /** The display-ready array per entity: Enriched* where an enrich function
   *  exists, the raw array otherwise. One key per entity so no page has to
   *  know which is which. Reuse these; never re-enrich in the page. */
  enriched: { auffuehrungen: Auffuehrungen[]; saalplan: Saalplan[]; reservierungen: EnrichedReservierungen[]; reserviertePlaetze: EnrichedReserviertePlaetze[] };
}

export function useEntityCrud(data: EntityCrudData, options?: EntityCrudOptions): EntityCrud {
  const overlay = useRecordOverlayStack<OverlayItem>();
  // the platform's rights of the signed-in user (lib/permissions.ts) — unknown = allowed
  const perms = usePermissions();
  const refuse = () => { toast.error(t('perm_denied_title'), { description: t('perm_denied_desc') }); };
  const [auffuehrungenDialog, setAuffuehrungenDialog] = useState<{ defaults?: AuffuehrungenDialogDefaults; editing?: Auffuehrungen } | null>(null);
  const [saalplanDialog, setSaalplanDialog] = useState<{ defaults?: SaalplanDialogDefaults; editing?: Saalplan } | null>(null);
  const [reservierungenDialog, setReservierungenDialog] = useState<{ defaults?: ReservierungenDialogDefaults; editing?: Reservierungen } | null>(null);
  const [reserviertePlaetzeDialog, setReserviertePlaetzeDialog] = useState<{ defaults?: ReserviertePlaetzeDialogDefaults; editing?: ReserviertePlaetze } | null>(null);
  const enrichedReservierungen = useMemo(() => enrichReservierungen(data.reservierungen, { auffuehrungenMap: data.auffuehrungenMap }), [data.reservierungen, data.auffuehrungenMap]);
  const enrichedReserviertePlaetze = useMemo(() => enrichReserviertePlaetze(data.reserviertePlaetze, { reservierungenMap: data.reservierungenMap, auffuehrungenMap: data.auffuehrungenMap, saalplanMap: data.saalplanMap }), [data.reserviertePlaetze, data.reservierungenMap, data.auffuehrungenMap, data.saalplanMap]);

  function detailAuffuehrungen(record: Auffuehrungen, push = false) {
    const item: OverlayItem = { type: 'auffuehrungen', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitAuffuehrungen(fields: Auffuehrungen['fields']) {
    const editing = auffuehrungenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setAuffuehrungen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateAuffuehrungenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('auffuehrungen')} — ${t('crud_updated')}`, async () => {
        data.setAuffuehrungen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateAuffuehrungenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('auffuehrungen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createAuffuehrungenEntry(fields);
      undoToast(`${appLabel('auffuehrungen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('auffuehrungen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailSaalplan(record: Saalplan, push = false) {
    const item: OverlayItem = { type: 'saalplan', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitSaalplan(fields: Saalplan['fields']) {
    const editing = saalplanDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setSaalplan(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateSaalplanEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('saalplan')} — ${t('crud_updated')}`, async () => {
        data.setSaalplan(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateSaalplanEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('saalplan', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createSaalplanEntry(fields);
      undoToast(`${appLabel('saalplan')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('saalplan', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailReservierungen(record: Reservierungen, push = false) {
    const rec = enrichedReservierungen.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'reservierungen', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitReservierungen(fields: Reservierungen['fields']) {
    const editing = reservierungenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setReservierungen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateReservierungenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('reservierungen')} — ${t('crud_updated')}`, async () => {
        data.setReservierungen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateReservierungenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('reservierungen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createReservierungenEntry(fields);
      undoToast(`${appLabel('reservierungen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('reservierungen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailReserviertePlaetze(record: ReserviertePlaetze, push = false) {
    const rec = enrichedReserviertePlaetze.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'reserviertePlaetze', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitReserviertePlaetze(fields: ReserviertePlaetze['fields']) {
    const editing = reserviertePlaetzeDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setReserviertePlaetze(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateReserviertePlaetzeEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('reservierte_plaetze')} — ${t('crud_updated')}`, async () => {
        data.setReserviertePlaetze(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateReserviertePlaetzeEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('reservierte_plaetze', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createReserviertePlaetzeEntry(fields);
      undoToast(`${appLabel('reservierte_plaetze')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('reservierte_plaetze', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  const surfaces = (
    <>
      <AuffuehrungenDialog
        open={auffuehrungenDialog !== null}
        onClose={() => setAuffuehrungenDialog(null)}
        onSubmit={submitAuffuehrungen}
        defaultValues={auffuehrungenDialog?.defaults}
        recordId={auffuehrungenDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Auffuehrungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Auffuehrungen']}
      />
      <SaalplanDialog
        open={saalplanDialog !== null}
        onClose={() => setSaalplanDialog(null)}
        onSubmit={submitSaalplan}
        defaultValues={saalplanDialog?.defaults}
        recordId={saalplanDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Saalplan']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Saalplan']}
      />
      <ReservierungenDialog
        open={reservierungenDialog !== null}
        onClose={() => setReservierungenDialog(null)}
        onSubmit={submitReservierungen}
        defaultValues={reservierungenDialog?.defaults}
        recordId={reservierungenDialog?.editing?.record_id}
        auffuehrungenList={data.auffuehrungen}
        enablePhotoScan={AI_PHOTO_SCAN['Reservierungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Reservierungen']}
      />
      <ReserviertePlaetzeDialog
        open={reserviertePlaetzeDialog !== null}
        onClose={() => setReserviertePlaetzeDialog(null)}
        onSubmit={submitReserviertePlaetze}
        defaultValues={reserviertePlaetzeDialog?.defaults}
        recordId={reserviertePlaetzeDialog?.editing?.record_id}
        reservierungenList={data.reservierungen}
        auffuehrungenList={data.auffuehrungen}
        saalplanList={data.saalplan}
        enablePhotoScan={AI_PHOTO_SCAN['ReserviertePlaetze']}
        enablePhotoLocation={AI_PHOTO_LOCATION['ReserviertePlaetze']}
      />
      <RecordOverlayHost
        overlay={overlay}
        placement={options?.placement}
        size={options?.size}
        footer={options?.footer}
        render={(top) => {
          if (top.type === 'auffuehrungen') {
            return (
              <>
                <RecordHeader title={displayNameOf('auffuehrungen', top.record.fields as Record<string, unknown>) || appLabel('auffuehrungen')} subtitle={top.record.fields.beginn ? formatDate(top.record.fields.beginn) : undefined} />
                <AuffuehrungenDetails
                  record={top.record}
                  reservierungenList={data.reservierungen}
                  onOpenReservierungen={(r) => detailReservierungen(r, true)}
                  onAddReservierungen={perms.canWrite('reservierungen') ? () => setReservierungenDialog({ defaults: { auffuehrung: createRecordUrl(APP_IDS.AUFFUEHRUNGEN, top.record.record_id) } }) : undefined}
                  reserviertePlaetzeList={data.reserviertePlaetze}
                  onOpenReserviertePlaetze={(r) => detailReserviertePlaetze(r, true)}
                  onAddReserviertePlaetze={perms.canWrite('reservierte_plaetze') ? () => setReserviertePlaetzeDialog({ defaults: { auffuehrung: createRecordUrl(APP_IDS.AUFFUEHRUNGEN, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'saalplan') {
            return (
              <>
                <RecordHeader title={displayNameOf('saalplan', top.record.fields as Record<string, unknown>) || appLabel('saalplan')} subtitle={undefined} />
                <SaalplanDetails
                  record={top.record}
                  reserviertePlaetzeList={data.reserviertePlaetze}
                  onOpenReserviertePlaetze={(r) => detailReserviertePlaetze(r, true)}
                  onAddReserviertePlaetze={perms.canWrite('reservierte_plaetze') ? () => setReserviertePlaetzeDialog({ defaults: { sitzplatz: createRecordUrl(APP_IDS.SAALPLAN, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'reservierungen') {
            return (
              <>
                <RecordHeader title={displayNameOf('reservierungen', top.record.fields as Record<string, unknown>) || appLabel('reservierungen')} subtitle={top.record.fields.bezahlt_am ? formatDate(top.record.fields.bezahlt_am) : undefined} />
                <ReservierungenDetails
                  record={top.record}
                  auffuehrungenList={data.auffuehrungen}
                  onOpenAuffuehrungen={(r) => detailAuffuehrungen(r, true)}
                  reserviertePlaetzeList={data.reserviertePlaetze}
                  onOpenReserviertePlaetze={(r) => detailReserviertePlaetze(r, true)}
                  onAddReserviertePlaetze={perms.canWrite('reservierte_plaetze') ? () => setReserviertePlaetzeDialog({ defaults: { reservierung: createRecordUrl(APP_IDS.RESERVIERUNGEN, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'reserviertePlaetze') {
            return (
              <>
                <RecordHeader title={displayNameOf('reservierte_plaetze', top.record.fields as Record<string, unknown>) || appLabel('reservierte_plaetze')} subtitle={undefined} />
                <ReserviertePlaetzeDetails
                  record={top.record}
                  reservierungenList={data.reservierungen}
                  onOpenReservierungen={(r) => detailReservierungen(r, true)}
                  auffuehrungenList={data.auffuehrungen}
                  onOpenAuffuehrungen={(r) => detailAuffuehrungen(r, true)}
                  saalplanList={data.saalplan}
                  onOpenSaalplan={(r) => detailSaalplan(r, true)}
                />
              </>
            );
          }
          return null;
        }}
        canEdit={(top) => {
          if (top.type === 'auffuehrungen') return perms.canWrite('auffuehrungen');
          if (top.type === 'saalplan') return perms.canWrite('saalplan');
          if (top.type === 'reservierungen') return perms.canWrite('reservierungen');
          if (top.type === 'reserviertePlaetze') return perms.canWrite('reservierte_plaetze');
          return true;
        }}
        onEdit={(top) => {
          overlay.close();
          if (top.type === 'auffuehrungen') setAuffuehrungenDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'saalplan') setSaalplanDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'reservierungen') setReservierungenDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'reserviertePlaetze') setReserviertePlaetzeDialog({ editing: top.record, defaults: top.record.fields });
        }}
      />
    </>
  );

  return {
    overlay,
    surfaces,
    auffuehrungen: {
      openCreate: (defaults?: AuffuehrungenDialogDefaults) => (perms.canWrite('auffuehrungen') ? setAuffuehrungenDialog({ defaults }) : refuse()),
      openEdit: (record: Auffuehrungen) => (perms.canWrite('auffuehrungen') ? setAuffuehrungenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Auffuehrungen) => detailAuffuehrungen(record, false),
      canWrite: perms.canWrite('auffuehrungen'),
    },
    saalplan: {
      openCreate: (defaults?: SaalplanDialogDefaults) => (perms.canWrite('saalplan') ? setSaalplanDialog({ defaults }) : refuse()),
      openEdit: (record: Saalplan) => (perms.canWrite('saalplan') ? setSaalplanDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Saalplan) => detailSaalplan(record, false),
      canWrite: perms.canWrite('saalplan'),
    },
    reservierungen: {
      openCreate: (defaults?: ReservierungenDialogDefaults) => (perms.canWrite('reservierungen') ? setReservierungenDialog({ defaults }) : refuse()),
      openEdit: (record: Reservierungen) => (perms.canWrite('reservierungen') ? setReservierungenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Reservierungen) => detailReservierungen(record, false),
      canWrite: perms.canWrite('reservierungen'),
    },
    reserviertePlaetze: {
      openCreate: (defaults?: ReserviertePlaetzeDialogDefaults) => (perms.canWrite('reservierte_plaetze') ? setReserviertePlaetzeDialog({ defaults }) : refuse()),
      openEdit: (record: ReserviertePlaetze) => (perms.canWrite('reservierte_plaetze') ? setReserviertePlaetzeDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: ReserviertePlaetze) => detailReserviertePlaetze(record, false),
      canWrite: perms.canWrite('reservierte_plaetze'),
    },
    enriched: { auffuehrungen: data.auffuehrungen, saalplan: data.saalplan, reservierungen: enrichedReservierungen, reserviertePlaetze: enrichedReserviertePlaetze },
  };
}
