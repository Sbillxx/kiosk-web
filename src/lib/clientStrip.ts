import {
  FILTER_CSS_MAP,
  FRAME_STYLE_MAP,
  type FilterType,
  type FrameColor,
  type LayoutType,
} from "@/types/kiosk";

/**
 * Mengambil 1 frame foto dari elemen <video> webcam.
 * Jika mirrored=true, hasil jepretan otomatis di-flip horizontal agar sama persis dengan tampilan Mirror ON.
 */
export function captureWebcamFrame(
  video: HTMLVideoElement,
  mirrored: boolean = true
): string | null {
  const w = video.videoWidth || 1280;
  const h = video.videoHeight || 720;
  if (w === 0 || h === 0) return null;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  if (mirrored) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.92);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawCropped(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const imgRatio = img.width / img.height;
  const targetRatio = dw / dh;
  let sx = 0,
    sy = 0,
    sw = img.width,
    sh = img.height;

  if (imgRatio > targetRatio) {
    sw = img.height * targetRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / targetRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function detectAlphaHoles(
  overlay: HTMLImageElement,
  w: number,
  h: number
): Array<{ x: number; y: number; w: number; h: number }> {
  const tmp = document.createElement("canvas");
  tmp.width = w;
  tmp.height = h;
  const tctx = tmp.getContext("2d");
  if (!tctx) return [];
  tctx.drawImage(overlay, 0, 0, w, h);
  const data = tctx.getImageData(0, 0, w, h).data;

  const visited = new Uint8Array(w * h);
  const minArea = Math.floor(w * h * 0.02);
  const boxes: Array<{ x: number; y: number; w: number; h: number }> = [];
  const queue = new Int32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (data[idx * 4 + 3] < 128 && !visited[idx]) {
        let head = 0;
        let tail = 0;
        queue[tail++] = idx;
        visited[idx] = 1;
        let minx = x,
          miny = y,
          maxx = x,
          maxy = y;
        let area = 0;

        while (head < tail) {
          const cur = queue[head++];
          const cx = cur % w;
          const cy = (cur - cx) / w;
          area++;
          if (cx < minx) minx = cx;
          if (cy < miny) miny = cy;
          if (cx > maxx) maxx = cx;
          if (cy > maxy) maxy = cy;

          const neighbors = [
            cx + 1 < w ? cur + 1 : -1,
            cx - 1 >= 0 ? cur - 1 : -1,
            cy + 1 < h ? cur + w : -1,
            cy - 1 >= 0 ? cur - w : -1,
          ];
          for (const n of neighbors) {
            if (n !== -1 && !visited[n] && data[n * 4 + 3] < 128) {
              visited[n] = 1;
              queue[tail++] = n;
            }
          }
        }

        if (area >= minArea) {
          boxes.push({
            x: minx,
            y: miny,
            w: maxx - minx + 1,
            h: maxy - miny + 1,
          });
        }
      }
    }
  }

  boxes.sort((a, b) => Math.floor(a.y / 40) - Math.floor(b.y / 40) || a.x - b.x);
  return boxes;
}

export async function buildClientStrip(opts: {
  photoUrls: string[];
  layout: LayoutType;
  frameColor: FrameColor;
  filter: FilterType;
  title: string;
  dateStr: string;
}): Promise<string> {
  const { photoUrls, layout, frameColor, filter, title, dateStr } = opts;
  const loaded = await Promise.all(photoUrls.map((u) => loadImage(u)));
  const cssFilter = FILTER_CSS_MAP[filter] || "none";

  // Mode Custom PNG Template ("newspaper")
  if (frameColor === "newspaper") {
    try {
      const overlay = await loadImage("/frames/custom_newspaper.png");
      const targetW = overlay.height > overlay.width * 1.5 ? 800 : 1600;
      const scale = overlay.width < targetW ? targetW / overlay.width : 1;
      const w = Math.round(overlay.width * scale);
      const h = Math.round(overlay.height * scale);

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);

      const holes = detectAlphaHoles(overlay, w, h);
      ctx.save();
      ctx.filter = cssFilter;
      holes.forEach((box, idx) => {
        const img = loaded[idx % loaded.length];
        drawCropped(ctx, img, box.x, box.y, box.w, box.h);
      });
      ctx.restore();

      ctx.drawImage(overlay, 0, 0, w, h);
      return canvas.toDataURL("image/jpeg", 0.92);
    } catch {
      // Fallback ke frame standar jika PNG gagal dimuat
    }
  }

  const theme = FRAME_STYLE_MAP[frameColor] || FRAME_STYLE_MAP.white;
  let canvasW = 800;
  let canvasH = 2400;
  let cols = 1;
  let rows = 3;
  let marginX = 60;
  let marginTop = 90;
  let gap = 45;
  let footerH = 320;

  if (layout === "grid_4") {
    canvasW = 1600;
    canvasH = 2400;
    cols = 2;
    rows = 2;
    marginX = 70;
    marginTop = 100;
    gap = 40;
    footerH = 240;
  } else if (layout === "strip_4") {
    canvasW = 800;
    canvasH = 2400;
    cols = 1;
    rows = 4;
    marginX = 55;
    marginTop = 80;
    gap = 35;
    footerH = 280;
  }

  const canvas = document.createElement("canvas");
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, canvasW, canvasH);

  const availW = canvasW - 2 * marginX - (cols - 1) * gap;
  const photoW = Math.floor(availW / cols);
  const availH = canvasH - marginTop - footerH - (rows - 1) * gap;
  const photoH = Math.floor(availH / rows);

  ctx.save();
  ctx.filter = cssFilter;
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (idx < loaded.length) {
        const px = marginX + c * (photoW + gap);
        const py = marginTop + r * (photoH + gap);
        drawCropped(ctx, loaded[idx], px, py, photoW, photoH);
        idx++;
      }
    }
  }
  ctx.restore();

  const footerCenterY = canvasH - footerH / 2;
  ctx.fillStyle = theme.text;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 36px sans-serif";
  ctx.fillText(title.trim() || "SUMPAH BOOT", canvasW / 2, footerCenterY - 22);
  ctx.font = "500 22px monospace";
  ctx.globalAlpha = 0.7;
  ctx.fillText(dateStr, canvasW / 2, footerCenterY + 24);
  ctx.globalAlpha = 1;

  return canvas.toDataURL("image/jpeg", 0.92);
}
