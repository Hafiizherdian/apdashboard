import { NextRequest, NextResponse } from "next/server";
import { actionPlanExists, deleteAnalisa, getAnalisa, saveAnalisa } from "@/lib/repositories/analisaRepository";
import { bacaAnalisa } from "@/lib/utils/analisa";
import { AnalisaFormatError, parseAnalisaBuffer } from "@/lib/utils/parseAnalisa";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

const MAX_SIZE = 5 * 1024 * 1024; // 5 MB

async function readId(params: Params["params"]): Promise<number | null> {
  const raw = (await params).id;
  return /^\d+$/.test(raw) ? Number(raw) : null;
}

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(_req: NextRequest, { params }: Params) {
  const id = await readId(params);
  if (id === null) return fail("ID tidak valid", 400);

  try {
    return NextResponse.json({ success: true, data: await getAnalisa(id) });
  } catch (err) {
    console.error("Gagal ambil analisa:", err);
    return fail("Gagal mengambil data analisa.", 500);
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  const id = await readId(params);
  if (id === null) return fail("ID tidak valid", 400);

  try {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return fail("File tidak ditemukan.", 400);
    if (!/\.(xlsx|xlsm)$/i.test(file.name)) return fail("Format file harus .xlsx atau .xlsm", 400);
    // if (file.size > MAX_SIZE) return fail("Ukuran file maksimal 5 MB.", 400);
    if (!(await actionPlanExists(id))) return fail("Action plan tidak ditemukan", 404);

    const parsed = await parseAnalisaBuffer(Buffer.from(await file.arrayBuffer()));
    await saveAnalisa(id, parsed, file.name);
    return NextResponse.json({ success: true, data: await getAnalisa(id) }, { status: 201 });
  } catch (err) {
    if (err instanceof AnalisaFormatError) return fail(err.message, 422);
    console.error("Gagal upload analisa:", err);
    return fail("Gagal memproses file analisa.", 500);
  }
}

/** Simpan hasil edit dari halaman Analisa */
export async function PUT(req: NextRequest, { params }: Params) {
  const id = await readId(params);
  if (id === null) return fail("ID tidak valid", 400);

  const data = bacaAnalisa(await req.json().catch(() => null));
  if (!data) return fail("Data analisa tidak valid.", 400);

  try {
    const current = await getAnalisa(id);
    if (!current) return fail("Analisa tidak ditemukan", 404);
    await saveAnalisa(id, data, current.sourceFilename);
    return NextResponse.json({ success: true, data: await getAnalisa(id) });
  } catch (err) {
    console.error("Gagal simpan analisa:", err);
    return fail("Gagal menyimpan analisa.", 500);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const id = await readId(params);
  if (id === null) return fail("ID tidak valid", 400);

  try {
    await deleteAnalisa(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Gagal hapus analisa:", err);
    return fail("Gagal menghapus data analisa.", 500);
  }
}