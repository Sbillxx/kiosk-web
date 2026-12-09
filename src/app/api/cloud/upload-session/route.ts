import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";

const DEFAULT_GDRIVE_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbxonisKAGWggAWFNKo2oEm0-EFTM81TxAsFRZowANSwpI3AbYvS5kvB6XPZt8LVokkg/exec";

const COUNTER_FILE = path.join("/tmp", "sumpah_boot_wc_counter.json");
let memoryCounter = 0;

function formatWcId(n: number): string {
  return `WC-${String(n).padStart(4, "0")}`;
}

function readLocalCounter(): number {
  let last = memoryCounter;
  try {
    if (fs.existsSync(COUNTER_FILE)) {
      const raw = JSON.parse(fs.readFileSync(COUNTER_FILE, "utf8"));
      if (typeof raw?.lastId === "number" && raw.lastId > last) {
        last = raw.lastId;
      }
    }
  } catch {}
  return last;
}

function writeLocalCounter(val: number) {
  memoryCounter = val;
  try {
    fs.writeFileSync(COUNTER_FILE, JSON.stringify({ lastId: val }), "utf8");
  } catch {}
}

async function sessionExistsInGDrive(
  scriptUrl: string,
  sessionId: string
): Promise<boolean> {
  try {
    const res = await fetch(
      `${scriptUrl}?action=get_session&session_id=${encodeURIComponent(sessionId)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return false;
    const data = await res.json();
    // Jika success=true atau ada raw_photos/strip, berarti folder sudah dipakai
    return Boolean(
      data?.success ||
        data?.strip_url ||
        (Array.isArray(data?.raw_photos) && data.raw_photos.length > 0)
    );
  } catch {
    return false;
  }
}

async function allocateNextWcSessionId(scriptUrl: string): Promise<string> {
  let candidate = readLocalCounter() + 1;

  // Cek batch 5 sekaligus jika instance baru cold-start agar tetap cepat menemukan nomor kosong
  for (let round = 0; round < 20; round++) {
    const batch = Array.from({ length: 5 }, (_, i) => candidate + i);
    const existsList = await Promise.all(
      batch.map((n) => sessionExistsInGDrive(scriptUrl, formatWcId(n)))
    );
    const freeIdx = existsList.findIndex((exists) => !exists);
    if (freeIdx !== -1) {
      const chosen = batch[freeIdx];
      writeLocalCounter(chosen);
      return formatWcId(chosen);
    }
    candidate += 5;
  }

  writeLocalCounter(candidate);
  return formatWcId(candidate);
}

function stripBase64Prefix(dataUrl: string): string {
  const idx = dataUrl.indexOf("base64,");
  return idx !== -1 ? dataUrl.slice(idx + 7) : dataUrl;
}

async function uploadToGDrive(
  scriptUrl: string,
  sessionId: string,
  fileName: string,
  dataUrl: string
) {
  const payload = {
    action: "upload",
    session_id: sessionId,
    file_name: fileName,
    mime_type: "image/jpeg",
    base64: stripBase64Prefix(dataUrl),
  };

  const res = await fetch(scriptUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    redirect: "follow",
  });

  if (!res.ok) {
    throw new Error(`GDrive HTTP ${res.status} untuk ${fileName}`);
  }
  return res.json();
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const scriptUrl =
      process.env.GDRIVE_SCRIPT_URL ||
      process.env.NEXT_PUBLIC_GDRIVE_SCRIPT_URL ||
      DEFAULT_GDRIVE_SCRIPT_URL;

    const requestedSid =
      typeof body.sessionId === "string" && body.sessionId.trim()
        ? body.sessionId.trim()
        : null;

    const sessionId =
      requestedSid || (await allocateNextWcSessionId(scriptUrl));
    const stripDataUrl: string | undefined = body.stripDataUrl;
    const photoDataUrls: string[] = Array.isArray(body.photoDataUrls)
      ? body.photoDataUrls
      : [];

    // WAJIB upload berurutan (sequential), JANGAN paralel:
    // Agar Google Apps Script membuat HANYA 1 folder, tidak duplikat akibat race condition.
    if (stripDataUrl) {
      await uploadToGDrive(
        scriptUrl,
        sessionId,
        `strip_${sessionId}.jpg`,
        stripDataUrl
      );
    }

    for (let idx = 0; idx < photoDataUrls.length; idx++) {
      const url = photoDataUrls[idx];
      if (url) {
        await uploadToGDrive(
          scriptUrl,
          sessionId,
          `pose_${idx + 1}_${sessionId}.jpg`,
          url
        );
      }
    }

    return NextResponse.json({
      success: true,
      sessionId,
    });
  } catch (err) {
    console.error("[upload-session] Error:", err);
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Upload gagal",
      },
      { status: 500 }
    );
  }
}
