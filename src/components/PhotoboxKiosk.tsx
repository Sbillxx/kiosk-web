"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import TopBar from "./TopBar";
import WelcomeScreen from "./WelcomeScreen";
import PaymentScreen from "./PaymentScreen";
import SetupScreen from "./SetupScreen";
import ShootScreen from "./ShootScreen";
import ReviewScreen from "./ReviewScreen";
import ProcessingScreen from "./ProcessingScreen";
import ResultScreen from "./ResultScreen";
import {
  initAudio,
  playBeep,
  playBuzzerSound,
  playPaidChime,
  playShutterSound,
  playSuccessChime,
} from "@/lib/audio";
import { buildClientStrip, captureWebcamFrame } from "@/lib/clientStrip";
import QRCode from "qrcode";
import type {
  CameraStatus,
  FilterType,
  FrameColor,
  LayoutType,
  PaymentOrder,
  ScreenName,
  VideoDeviceOption,
} from "@/types/kiosk";

function getTodayStr() {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

/**
 * Otomatis memilih alamat Python Hardware Agent:
 * - Di localhost:3000 -> pakai Next.js proxy (/api/hardware)
 * - Di domain publik HTTPS (Vercel / Rocky Linux) -> browser PC booth langsung
 *   menembak Python lokal di http://127.0.0.1:5000
 */
function getHardwareEndpoints() {
  const envBase = (process.env.NEXT_PUBLIC_HARDWARE_API_BASE || "").replace(/\/$/, "");
  if (envBase) {
    return { apiBase: `${envBase}/api`, assetBase: envBase };
  }
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host !== "localhost" && host !== "127.0.0.1") {
      return { apiBase: "http://127.0.0.1:5000/api", assetBase: "http://127.0.0.1:5000" };
    }
  }
  return { apiBase: "/api/hardware", assetBase: "" };
}

function resolveAssetUrl(assetPath: string | null | undefined): string | null {
  if (!assetPath) return null;
  if (/^https?:\/\//i.test(assetPath)) return assetPath;
  const { assetBase } = getHardwareEndpoints();
  return `${assetBase}${assetPath}`;
}

export default function PhotoboxKiosk() {
  const [screen, setScreen] = useState<ScreenName>("welcome");
  const [dateStr, setDateStr] = useState("18.11.2026");

  // Camera status dari Python ("The Muscle" di port 5000)
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>({
    connected: false,
    running: false,
    cameraName: "Canon EOS 7D",
  });

  // Payment QRIS state (Midtrans + SSE)
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState(false);
  const sseRef = useRef<EventSource | null>(null);

  // Setup & Session state
  const [layout, setLayout] = useState<LayoutType>("strip_4");
  const [frameColor, setFrameColor] = useState<FrameColor>("newspaper");
  const [filter, setFilter] = useState<FilterType>("original");
  const [title, setTitle] = useState("SUMPAH BOOT");
  const [sessionId, setSessionId] = useState<string | null>(null);

  // QR Code download target state
  const [qrMode, setQrMode] = useState<"auto" | "tunnel" | "lan" | "custom">("auto");
  const [customQrUrl, setCustomQrUrl] = useState("");

  const getEffectiveDownloadBase = useCallback(() => {
    if (qrMode === "auto") {
      return typeof window !== "undefined" ? window.location.origin : "";
    }
    if (qrMode === "tunnel") {
      return customQrUrl.trim() || (typeof window !== "undefined" ? window.location.origin : "");
    }
    if (qrMode === "lan") {
      return ""; // Python backend akan fallback ke IP LAN lokal otomatis
    }
    if (qrMode === "custom") {
      return customQrUrl.trim();
    }
    return typeof window !== "undefined" ? window.location.origin : "";
  }, [qrMode, customQrUrl]);

  // Shoot & Slots state
  const totalSlots = layout.includes("4") ? 4 : 3;
  const [slots, setSlots] = useState<(string | null)[]>([null, null, null]);
  const [activeSlotIndex, setActiveSlotIndex] = useState(0);
  const [isRetakeMode, setIsRetakeMode] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [shotPreview, setShotPreview] = useState<{ url: string; slotNum: string } | null>(null);
  const [flashActive, setFlashActive] = useState(false);
  const [mirrored, setMirrored] = useState(true);

  // Global 3-minute timer (180s)
  const [secondsLeft, setSecondsLeft] = useState(180);
  const [timerRunning, setTimerRunning] = useState(false);
  const [isSessionExpired, setIsSessionExpired] = useState(false);
  const [showTimesUpModal, setShowTimesUpModal] = useState(false);

  // Video / HDMI Capture Card state
  const [videoDevices, setVideoDevices] = useState<VideoDeviceOption[]>([
    { value: "auto", label: "Otomatis (HDMI 60 FPS)" },
    { value: "dcc_usb", label: "USB digiCamControl" },
  ]);
  const [videoSource, setVideoSource] = useState("auto");
  const [preferredVideoId, setPreferredVideoId] = useState<string | null>(null);
  const [usbLiveviewSrc, setUsbLiveviewSrc] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Result state
  const [stripUrl, setStripUrl] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [updatingFilter, setUpdatingFilter] = useState(false);

  // UI Preview Switcher Bar
  const [showPreviewBar, setShowPreviewBar] = useState(true);

  useEffect(() => {
    setDateStr(getTodayStr());
  }, []);

  // ================= POLLING STATUS KAMERA DARI PYTHON =================
  useEffect(() => {
    let mounted = true;
    async function pollStatus() {
      try {
        const { apiBase } = getHardwareEndpoints();
        const res = await fetch(`${apiBase}/status`, { cache: "no-store" });
        const data = await res.json();
        if (!mounted) return;
        setCameraStatus({
          connected: Boolean(data.camera_connected),
          running: Boolean(data.dcc_running),
          cameraName: data.camera_name || "Canon EOS 7D",
        });
      } catch {
        if (!mounted) return;
        setCameraStatus((prev) => ({ ...prev, connected: false, running: false }));
      }
    }
    pollStatus();
    const id = setInterval(pollStatus, 4000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, []);

  // ================= WEBRTC / HDMI DEVICE DISCOVERY =================
  const populateCameraDevices = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }
    try {
      try {
        const temp = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        temp.getTracks().forEach((t) => t.stop());
      } catch {}

      const devices = await navigator.mediaDevices.enumerateDevices();
      const vids = devices.filter((d) => d.kind === "videoinput");

      const opts: VideoDeviceOption[] = [
        { value: "auto", label: "Otomatis (HDMI 60 FPS)" },
      ];
      let detectedCardId: string | null = null;

      vids.forEach((dev, idx) => {
        const label = dev.label || `Kamera ${idx + 1}`;
        opts.push({ value: dev.deviceId, label });
        const lower = label.toLowerCase();
        if (
          lower.includes("game link") ||
          lower.includes("ezcap") ||
          lower.includes("capture") ||
          lower.includes("cam link") ||
          lower.includes("hdmi") ||
          lower.includes("usb video")
        ) {
          detectedCardId = dev.deviceId;
        }
      });

      opts.push({ value: "dcc_usb", label: "USB digiCamControl" });
      setVideoDevices(opts);

      if (detectedCardId) {
        setPreferredVideoId(detectedCardId);
        setVideoSource((prev) => (prev === "auto" ? detectedCardId! : prev));
      }
    } catch {}
  }, []);

  useEffect(() => {
    populateCameraDevices();
  }, [populateCameraDevices]);

  // ================= LIVE VIEW STREAM MANAGER =================
  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (screen !== "shoot") {
      stopCameraStream();
      return;
    }

    if (videoSource === "dcc_usb" && cameraStatus.running) {
      stopCameraStream();
      let active = true;
      const tick = () => {
        if (!active) return;
        const { apiBase } = getHardwareEndpoints();
        setUsbLiveviewSrc(`${apiBase}/liveview.jpg?t=${Date.now()}`);
      };
      tick();
      const id = setInterval(tick, 120);
      return () => {
        active = false;
        clearInterval(id);
      };
    }

    let cancelled = false;
    async function startHdmi() {
      if (!navigator.mediaDevices?.getUserMedia) return;
      const targetId =
        videoSource === "auto" || videoSource === "dcc_usb"
          ? preferredVideoId
          : videoSource;
      const constraints: MediaStreamConstraints = {
        video: targetId
          ? { deviceId: { exact: targetId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
          : { width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      };
      try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {}
    }

    startHdmi();
    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [screen, videoSource, preferredVideoId, cameraStatus.running, stopCameraStream]);

  // ================= GLOBAL 3-MINUTE SESSION TIMER =================
  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setTimerRunning(false);
          setIsSessionExpired(true);
          playBuzzerSound();
          setShowTimesUpModal(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  // ================= PAYMENT QRIS + REAL-TIME SSE =================
  const closeSse = useCallback(() => {
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }
    setSseConnected(false);
  }, []);

  const beginPaidSession = useCallback(() => {
    closeSse();
    playPaidChime();
    setSecondsLeft(180);
    setIsSessionExpired(false);
    setShowTimesUpModal(false);
    setTimerRunning(true);
    setScreen("setup");
  }, [closeSse]);

  const startPaymentFlow = useCallback(async () => {
    initAudio();
    closeSse();
    setOrder(null);
    setPaymentError(null);
    setPaymentLoading(true);
    setScreen("payment");

    // Pre-warming device kamera di background saat pelanggan scan QRIS
    populateCameraDevices();

    try {
      const res = await fetch("/api/payment/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!data.success || !data.order) {
        throw new Error(data.error || "Gagal membuat transaksi QRIS");
      }

      const created: PaymentOrder = data.order;
      setOrder(created);
      setPaymentLoading(false);

      // Buka koneksi SSE real-time untuk menerima webhook lunas instan (<50ms)
      const es = new EventSource(`/api/payment/events/${created.orderId}`);
      sseRef.current = es;

      es.onopen = () => setSseConnected(true);
      es.addEventListener("paid", (ev) => {
        try {
          const updated: PaymentOrder = JSON.parse((ev as MessageEvent).data);
          setOrder(updated);
        } catch {}
        setTimeout(() => beginPaidSession(), 500);
      });
      es.addEventListener("expired", () => {
        setPaymentError("QRIS kadaluwarsa. Klik Coba Lagi untuk membuat QR baru.");
        closeSse();
      });
      es.onerror = () => {
        setSseConnected(false);
      };
    } catch (err) {
      setPaymentLoading(false);
      setPaymentError(err instanceof Error ? err.message : "Error pembayaran");
    }
  }, [closeSse, populateCameraDevices, beginPaidSession]);

  const handleSimulatePaid = async () => {
    if (!order) return;
    try {
      await fetch("/api/payment/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.orderId }),
      });
    } catch {}

    // Fallback instan untuk environment serverless (Vercel) di mana SSE & POST bisa beda instance
    setOrder((prev) => (prev ? { ...prev, status: "settlement" } : prev));
    setTimeout(() => {
      if (sseRef.current) {
        beginPaidSession();
      }
    }, 450);
  };

  // ================= HARDWARE PYTHON CALLS =================
  const handleProceedCamera = async () => {
    try {
      const { apiBase } = getHardwareEndpoints();
      const res = await fetch(`${apiBase}/start-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          layout,
          frame_color: frameColor,
          filter,
          title,
        }),
      });
      const data = await res.json();
      const target = data.target_photos || totalSlots;
      setSessionId(data.session_id || null);
      setSlots(new Array(target).fill(null));
      setActiveSlotIndex(0);
      setIsRetakeMode(false);
      setIsCapturing(false);
      setStripUrl(null);
      setQrUrl(null);
      setDownloadUrl(null);
      if (!timerRunning && !isSessionExpired) {
        setSecondsLeft(180);
        setTimerRunning(true);
      }
      setScreen("shoot");
    } catch {
      // Tetap izinkan masuk layar kamera dalam mode Demo/Preview jika Python lokal offline
      setSlots(new Array(totalSlots).fill(null));
      setActiveSlotIndex(0);
      setIsRetakeMode(false);
      setIsCapturing(false);
      if (!timerRunning && !isSessionExpired) {
        setSecondsLeft(180);
        setTimerRunning(true);
      }
      setScreen("shoot");
    }
  };

  const triggerFlash = () => {
    setFlashActive(false);
    requestAnimationFrame(() => setFlashActive(true));
    setTimeout(() => setFlashActive(false), 420);
    playShutterSound();
  };

  const executeSlotCapture = useCallback(
    async (slotIdx: number, retakeFlag: boolean) => {
      const finalizeSlot = async (updatedSlots: (string | null)[], previewUrl: string) => {
        setSlots(updatedSlots);
        setShotPreview({
          url: previewUrl,
          slotNum: String(slotIdx + 1).padStart(2, "0"),
        });
        playSuccessChime();

        await new Promise((r) => setTimeout(r, 1600));
        setShotPreview(null);
        setIsCapturing(false);

        const allFilled = updatedSlots.every((s) => s !== null);
        if (retakeFlag) {
          setIsRetakeMode(false);
          if (allFilled) {
            setScreen("review");
          } else {
            const nextEmpty = updatedSlots.findIndex((s) => s === null);
            setActiveSlotIndex(nextEmpty !== -1 ? nextEmpty : 0);
          }
        } else if (allFilled) {
          setScreen("review");
        } else {
          const nextEmpty = updatedSlots.findIndex((s) => s === null);
          setActiveSlotIndex(nextEmpty !== -1 ? nextEmpty : slotIdx + 1);
        }
      };

      // 1. Coba capture lewat Backend Python (port 5000) jika service aktif
      if (cameraStatus.running) {
        try {
          const { apiBase } = getHardwareEndpoints();
          const res = await fetch(`${apiBase}/capture`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slot_index: slotIdx, mirrored }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.success && data.photo_url) {
              const updatedSlots: (string | null)[] = (data.slots || []).map(
                (s: string | null) => resolveAssetUrl(s)
              );
              await finalizeSlot(
                updatedSlots,
                `${resolveAssetUrl(data.photo_url)}?t=${Date.now()}`
              );
              return;
            }
          }
        } catch {
          // Port 5000 tidak merespons -> lanjut ke fallback Webcam di bawah
        }
      }

      // 2. Fallback otomatis ke Webcam Browser (mengikuti mode mirror aktif) saat port 5000 mati
      if (videoRef.current && videoRef.current.videoWidth > 0) {
        const dataUrl = captureWebcamFrame(videoRef.current, mirrored);
        if (dataUrl) {
          const updatedSlots = [...slots];
          while (updatedSlots.length < totalSlots) updatedSlots.push(null);
          updatedSlots[slotIdx] = dataUrl;
          await finalizeSlot(updatedSlots, dataUrl);
          return;
        }
      }

      alert(
        "Kamera tidak terdeteksi. Pastikan backend port 5000 menyala atau izinkan akses Webcam di browser."
      );
      setIsCapturing(false);
    },
    [cameraStatus.running, mirrored, slots, totalSlots]
  );

  const handleTriggerCapture = useCallback(() => {
    if (isCapturing || countdown !== null || screen !== "shoot") return;
    setIsCapturing(true);
    setCountdown(3);
    playBeep(800, 0.12);

    const slotSnapshot = activeSlotIndex;
    const retakeSnapshot = isRetakeMode;
    let c = 3;

    const timer = setInterval(async () => {
      c--;
      if (c > 0) {
        setCountdown(c);
        playBeep(c === 1 ? 1100 : 800, 0.12);
      } else {
        clearInterval(timer);
        setCountdown(null);
        triggerFlash();
        await executeSlotCapture(slotSnapshot, retakeSnapshot);
      }
    }, 1000);
  }, [isCapturing, countdown, screen, activeSlotIndex, isRetakeMode, executeSlotCapture]);

  // Keyboard shortcuts: Space (capture) & Alt+P (toggle preview bar)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === "p") {
        setShowPreviewBar((v) => !v);
        return;
      }
      const tag = document.activeElement?.tagName || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "Space" && screen === "shoot") {
        e.preventDefault();
        handleTriggerCapture();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [screen, handleTriggerCapture]);

  const generateClientFallbackStrip = async (
    targetFilter: FilterType,
    onlyStrip: boolean = false
  ) => {
    const validPhotos = slots.filter((s): s is string => Boolean(s));
    const dataStrip = await buildClientStrip({
      photoUrls: validPhotos,
      layout,
      frameColor,
      filter: targetFilter,
      title,
      dateStr,
    });

    let activeSid = sessionId || "";

    // Upload strip & foto asli berurutan ke 1 folder Google Drive (WC-0001, WC-0002, dst.)
    try {
      const res = await fetch("/api/cloud/upload-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSid || null,
          stripDataUrl: dataStrip,
          photoDataUrls: onlyStrip ? [] : validPhotos,
        }),
      });
      if (res.ok) {
        const upData = await res.json();
        if (upData?.sessionId) {
          activeSid = upData.sessionId;
          setSessionId(activeSid);
        }
      }
    } catch (err) {
      console.error("[Webcam Cloud Upload] Gagal:", err);
    }

    if (!activeSid) {
      activeSid = `WC-${Date.now()}`;
      setSessionId(activeSid);
    }

    // Jika dibuka di localhost, arahkan QR ke domain publik Vercel agar HP bisa scan & download dari Google Drive
    const rawOrigin =
      typeof window !== "undefined" ? window.location.origin : "https://kiosk-web-two.vercel.app";
    const isLocal =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    const baseTarget =
      qrMode === "custom" || qrMode === "tunnel"
        ? getEffectiveDownloadBase()
        : isLocal
        ? "https://kiosk-web-two.vercel.app"
        : rawOrigin;

    const dlUrl = `${baseTarget.replace(/\/$/, "")}/download/${activeSid}`;
    const qrData = await QRCode.toDataURL(dlUrl, { margin: 1, width: 220 });
    setStripUrl(dataStrip);
    setQrUrl(qrData);
    setDownloadUrl(dlUrl);
  };

  const handleGenerateStrip = async () => {
    setTimerRunning(false);
    const hasPhotos = slots.some((s) => s !== null);

    // Mode Preview UI (belum ada foto nyata) -> simulasi Proses -> Result
    if (!hasPhotos) {
      setScreen("processing");
      setTimeout(() => setScreen("preview"), 1800);
      return;
    }

    const isWebcamDataUrl = slots.some((s) => s?.startsWith("data:image/"));
    setScreen("processing");

    if (!isWebcamDataUrl && cameraStatus.running) {
      try {
        const { apiBase } = getHardwareEndpoints();
        const res = await fetch(`${apiBase}/generate-strip`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            layout,
            frame_color: frameColor,
            filter,
            title,
            download_base_url: getEffectiveDownloadBase(),
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            setStripUrl(`${resolveAssetUrl(data.strip_url)}?t=${Date.now()}`);
            setQrUrl(`${resolveAssetUrl(data.qr_url)}?t=${Date.now()}`);
            setDownloadUrl(data.download_url);
            setScreen("preview");
            return;
          }
        }
      } catch {
        // Fallback ke generator strip browser di bawah
      }
    }

    try {
      await generateClientFallbackStrip(filter);
      setScreen("preview");
    } catch (e) {
      alert("Error generate strip: " + (e instanceof Error ? e.message : String(e)));
      setScreen("review");
    }
  };

  const handleResultFilterChange = async (newFilter: FilterType) => {
    setFilter(newFilter);
    if (!stripUrl) return;

    const isWebcamDataUrl = slots.some((s) => s?.startsWith("data:image/"));
    setUpdatingFilter(true);
    try {
      if (!isWebcamDataUrl && sessionId && cameraStatus.running) {
        const { apiBase } = getHardwareEndpoints();
        const res = await fetch(`${apiBase}/generate-strip`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            layout,
            frame_color: frameColor,
            filter: newFilter,
            title,
            download_base_url: getEffectiveDownloadBase(),
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            setStripUrl(`${resolveAssetUrl(data.strip_url)}?t=${Date.now()}`);
            return;
          }
        }
      }
      if (slots.some((s) => s !== null)) {
        await generateClientFallbackStrip(newFilter, true);
      }
    } finally {
      setUpdatingFilter(false);
    }
  };

  const handlePrint = async () => {
    if (!stripUrl) {
      alert("Mode Preview UI: Belum ada strip foto asli untuk dicetak.");
      return;
    }
    try {
      const { apiBase } = getHardwareEndpoints();
      const res = await fetch(`${apiBase}/print`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        alert("🖨️ Strip sedang dikirim ke printer. Silakan ambil hasil cetakmu!");
      } else {
        alert("Gagal cetak: " + data.error);
      }
    } catch (e) {
      alert("Error print: " + (e instanceof Error ? e.message : String(e)));
    }
  };

  const resetToWelcome = () => {
    closeSse();
    stopCameraStream();
    setTimerRunning(false);
    setSecondsLeft(180);
    setIsSessionExpired(false);
    setShowTimesUpModal(false);
    setOrder(null);
    setSessionId(null);
    setStripUrl(null);
    setQrUrl(null);
    setDownloadUrl(null);
    setIsRetakeMode(false);
    setIsCapturing(false);
    setSlots(new Array(totalSlots).fill(null));
    setActiveSlotIndex(0);
    setScreen("welcome");
  };

  return (
    <>
      <div className={`flash-overlay ${flashActive ? "active" : ""}`} />

      <div className={`kiosk-shell ${screen === "shoot" ? "is-shoot" : ""}`}>
        <TopBar
          screen={screen}
          cameraStatus={cameraStatus}
          secondsLeft={secondsLeft}
        />

        {screen === "welcome" && (
          <WelcomeScreen dateStr={dateStr} onStart={startPaymentFlow} />
        )}

        {screen === "payment" && (
          <PaymentScreen
            order={order}
            loading={paymentLoading}
            error={paymentError}
            sseConnected={sseConnected}
            onRetry={startPaymentFlow}
            onCancel={resetToWelcome}
            onSimulatePaid={handleSimulatePaid}
          />
        )}

        {screen === "setup" && (
          <SetupScreen
            layout={layout}
            frameColor={frameColor}
            filter={filter}
            title={title}
            dateStr={dateStr}
            videoSource={videoSource}
            videoDevices={videoDevices}
            qrMode={qrMode}
            customQrUrl={customQrUrl}
            onChangeLayout={(val) => {
              setLayout(val);
              setSlots(new Array(val.includes("4") ? 4 : 3).fill(null));
            }}
            onChangeColor={setFrameColor}
            onChangeFilter={setFilter}
            onChangeTitle={setTitle}
            onChangeVideoSource={setVideoSource}
            onChangeQrMode={setQrMode}
            onChangeCustomQrUrl={setCustomQrUrl}
            onCancel={resetToWelcome}
            onProceedCamera={handleProceedCamera}
          />
        )}

        {screen === "shoot" && (
          <ShootScreen
            videoRef={videoRef}
            usbLiveviewSrc={usbLiveviewSrc}
            useUsbMode={videoSource === "dcc_usb" && cameraStatus.running}
            mirrored={mirrored}
            slots={slots}
            totalSlots={totalSlots}
            activeSlotIndex={activeSlotIndex}
            isRetakeMode={isRetakeMode}
            isCapturing={isCapturing}
            isSessionExpired={isSessionExpired}
            countdown={countdown}
            shotPreview={shotPreview}
            onToggleMirror={() => setMirrored((m) => !m)}
            onTriggerCapture={handleTriggerCapture}
            onSelectSlotRetake={(idx) => {
              setActiveSlotIndex(idx);
              setIsRetakeMode(true);
            }}
            onInlineSecondaryAction={() => {
              const filled = slots.filter((s) => s !== null).length;
              if (filled === totalSlots && !isRetakeMode) {
                setScreen("review");
                return;
              }
              for (let i = totalSlots - 1; i >= 0; i--) {
                if (slots[i]) {
                  setActiveSlotIndex(i);
                  setIsRetakeMode(true);
                  break;
                }
              }
            }}
          />
        )}

        {screen === "review" && (
          <ReviewScreen
            slots={slots}
            totalSlots={totalSlots}
            isSessionExpired={isSessionExpired}
            onRetakeSlot={(idx) => {
              setActiveSlotIndex(idx);
              setIsRetakeMode(true);
              setScreen("shoot");
            }}
            onProceedStrip={handleGenerateStrip}
          />
        )}

        {screen === "processing" && <ProcessingScreen />}

        {screen === "preview" && (
          <ResultScreen
            stripUrl={stripUrl}
            qrUrl={qrUrl}
            downloadUrl={downloadUrl}
            filter={filter}
            title={title}
            dateStr={dateStr}
            updatingFilter={updatingFilter}
            onChangeFilter={handleResultFilterChange}
            onPrint={handlePrint}
            onFinish={resetToWelcome}
          />
        )}
      </div>

      {/* Modal Waktu Habis */}
      {showTimesUpModal && (
        <div className="modal">
          <div className="modal-card">
            <div className="m modal-badge">⏰ WAKTU HABIS</div>
            <h3>Sesi 3 menit selesai!</h3>
            <p className="g">
              Waktu berpose sudah habis. Foto yang sudah diambil akan langsung disusun menjadi photo strip.
            </p>
            <button
              className="b full-width"
              type="button"
              onClick={() => {
                setShowTimesUpModal(false);
                if (slots.some((s) => s !== null)) {
                  handleGenerateStrip();
                } else {
                  resetToWelcome();
                }
              }}
            >
              BUAT STRIP SEKARANG ➔
            </button>
          </div>
        </div>
      )}

      {/* UI Preview Bar (Alt+P untuk toggle) */}
      {showPreviewBar && (
        <div className="ui-preview-bar">
          <span className="m preview-bar-label">👁️ PREVIEW:</span>
          {(
            [
              ["welcome", "1. Main"],
              ["payment", "2. QRIS"],
              ["setup", "3. Setup"],
              ["shoot", "4. Shoot"],
              ["review", "5. Review"],
              ["processing", "6. Proses"],
              ["preview", "7. Result"],
            ] as [ScreenName, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`preview-nav-btn ${screen === key ? "active" : ""}`}
              onClick={() => {
                if (key === "payment" && !order) {
                  startPaymentFlow();
                } else {
                  setScreen(key);
                }
              }}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className="preview-nav-close"
            title="Sembunyikan (Alt+P untuk munculkan lagi)"
            onClick={() => setShowPreviewBar(false)}
          >
            ✕
          </button>
        </div>
      )}
    </>
  );
}
