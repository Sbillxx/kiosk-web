import { NextResponse } from "next/server";

const DEFAULT_GDRIVE_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbxonisKAGWggAWFNKo2oEm0-EFTM81TxAsFRZowANSwpI3AbYvS5kvB6XPZt8LVokkg/exec";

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
    const sessionId: string =
      body.sessionId || `WC-${Date.now()}`;
    const stripDataUrl: string | undefined = body.stripDataUrl;
    const photoDataUrls: string[] = Array.isArray(body.photoDataUrls)
      ? body.photoDataUrls
      : [];

    const scriptUrl =
      process.env.GDRIVE_SCRIPT_URL ||
      process.env.NEXT_PUBLIC_GDRIVE_SCRIPT_URL ||
      DEFAULT_GDRIVE_SCRIPT_URL;

    const tasks: Promise<unknown>[] = [];

    if (stripDataUrl) {
      tasks.push(
        uploadToGDrive(
          scriptUrl,
          sessionId,
          `strip_${sessionId}.jpg`,
          stripDataUrl
        )
      );
    }

    photoDataUrls.forEach((url, idx) => {
      if (url) {
        tasks.push(
          uploadToGDrive(
            scriptUrl,
            sessionId,
            `pose_${idx + 1}_${sessionId}.jpg`,
            url
          )
        );
      }
    });

    await Promise.all(tasks);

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
