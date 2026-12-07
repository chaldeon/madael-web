// SERVER ONLY — pencatatan riwayat perubahan status SOP pelamar (FRE-TOOL-15b).
import { isMissingTableError } from '@/lib/applicationStatusServer';

export const SOP_HISTORY_MIGRATION_HINT =
  'Riwayat status SOP belum tersimpan karena tabel belum ada. Jalankan migrasi SQL FRE-TOOL-15a di Supabase.';

export const SOP_HISTORY_COLUMNS =
  'id, application_id, from_status_sop, to_status_sop, to_status_pipeline, reason, changed_by_nama, created_at';

export const SOP_HISTORY_LIMIT = 100;

// Catat satu perubahan status SOP ke application_sop_status_history.
// TIDAK melempar: status sudah berubah di database, jadi gagal mencatat tidak
// boleh membuat perubahan itu dianggap gagal. Activity log TIDAK ditulis di sini
// (route yang menulisnya, sekali per perubahan). Mengembalikan:
//   { entry }                 riwayat tersimpan
//   { error, missingTable }   riwayat gagal tersimpan
export async function recordSopStatusChange(
  admin,
  { app, fromStatusSop, toStatusSop, toStatusPipeline, reason = null, emp }
) {
  try {
    const { data: entry, error } = await admin
      .from('application_sop_status_history')
      .insert([
        {
          application_id: app.id,
          from_status_sop: fromStatusSop || null,
          to_status_sop: toStatusSop,
          to_status_pipeline: toStatusPipeline || null,
          reason: reason || null,
          changed_by: emp.id,
          changed_by_nama: emp.nama || null,
        },
      ])
      .select(SOP_HISTORY_COLUMNS)
      .single();
    if (error) {
      console.error('Gagal mencatat riwayat status SOP pelamar:', error);
      return { error, missingTable: isMissingTableError(error) };
    }
    return { entry };
  } catch (error) {
    console.error('Gagal mencatat riwayat status SOP pelamar:', error);
    return { error, missingTable: false };
  }
}
