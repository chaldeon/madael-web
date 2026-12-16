// SERVER ONLY — signed URL Supabase Storage untuk file privat.
// Dipakai setelah route memastikan hak akses; `path` wajib berasal dari
// database, bukan dari input klien.
import { NextResponse } from 'next/server';

export const SIGNED_URL_TTL_DETIK = 60;

export async function buatSignedUrl(admin, bucket, path) {
  const { data, error } = await admin.storage.from(bucket).createSignedUrl(path, SIGNED_URL_TTL_DETIK);
  if (error) console.error(`Signed URL ${bucket} error:`, error);
  return data?.signedUrl || null;
}

// Untuk <img>/<a>: alihkan ke signed URL tanpa menyimpan redirect di cache.
export function redirectPrivat(signedUrl) {
  const res = NextResponse.redirect(signedUrl, 302);
  res.headers.set('Cache-Control', 'private, no-store');
  return res;
}
