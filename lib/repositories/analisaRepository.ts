import { pool } from "@/lib/config/db";
import type { AnalisaData, AnalisaRecord } from "@/lib/utils/analisa";

const toNum = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
const toNums = (v: unknown): number[] => (Array.isArray(v) ? v.map(Number) : []);

export async function actionPlanExists(id: number): Promise<boolean> {
  const res = await pool.query(`SELECT 1 FROM action_plans WHERE id = $1`, [id]);
  return (res.rowCount ?? 0) > 0;
}

export async function getAnalisa(actionPlanId: number): Promise<AnalisaRecord | null> {
  const head = await pool.query(`SELECT * FROM action_plan_realisasi WHERE action_plan_id = $1`, [actionPlanId]);
  const h = head.rows[0];
  if (!h) return null;

  const kat = await pool.query(
    `SELECT * FROM action_plan_realisasi_kategori WHERE realisasi_id = $1 ORDER BY sort_order, id`,
    [h.id]
  );
  const items = await pool.query(
    `SELECT i.* FROM action_plan_realisasi_item i
     JOIN action_plan_realisasi_kategori k ON k.id = i.kategori_id
     WHERE k.realisasi_id = $1
     ORDER BY i.sort_order, i.id`,
    [h.id]
  );

  return {
    noApFile: h.no_ap_file,
    targetDos: toNum(h.target_dos),
    realisasiDos: toNum(h.realisasi_dos),
    targetBks: toNum(h.target_bks),
    targetRp: toNum(h.target_rp),
    realisasiBks: toNum(h.realisasi_bks),
    realisasiRp: toNum(h.realisasi_rp),
    minggu: h.minggu,
    peringatan: h.peringatan,
    sourceFilename: h.source_filename,
    updatedAt: new Date(h.updated_at).toISOString(),
    kategori: kat.rows.map((k) => ({
      nama: k.nama,
      budget: Number(k.budget),
      realisasi: Number(k.realisasi),
      mingguan: toNums(k.mingguan),
      items: items.rows
        .filter((i) => i.kategori_id === k.id)
        .map((i) => ({ nama: i.nama, mingguan: toNums(i.mingguan) })),
    })),
  };
}

/** Upload ulang / simpan hasil edit = data lama untuk AP ini diganti seluruhnya (dalam satu transaksi). */
export async function saveAnalisa(actionPlanId: number, data: AnalisaData, filename: string | null): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`DELETE FROM action_plan_realisasi WHERE action_plan_id = $1`, [actionPlanId]);

    const head = await client.query(
      `INSERT INTO action_plan_realisasi (
         action_plan_id, no_ap_file, target_dos, realisasi_dos, target_bks, target_rp,
         realisasi_bks, realisasi_rp, minggu, peringatan, source_filename
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
      [
        actionPlanId, data.noApFile, data.targetDos, data.realisasiDos, data.targetBks, data.targetRp,
        data.realisasiBks, data.realisasiRp, data.minggu, data.peringatan, filename,
      ]
    );

    for (const [ki, k] of data.kategori.entries()) {
      const kat = await client.query(
        `INSERT INTO action_plan_realisasi_kategori (realisasi_id, nama, budget, realisasi, mingguan, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        [head.rows[0].id, k.nama, k.budget, k.realisasi, k.mingguan, ki]
      );
      for (const [ii, item] of k.items.entries()) {
        await client.query(
          `INSERT INTO action_plan_realisasi_item (kategori_id, nama, mingguan, sort_order) VALUES ($1,$2,$3,$4)`,
          [kat.rows[0].id, item.nama, item.mingguan, ii]
        );
      }
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function deleteAnalisa(actionPlanId: number): Promise<void> {
  await pool.query(`DELETE FROM action_plan_realisasi WHERE action_plan_id = $1`, [actionPlanId]);
}