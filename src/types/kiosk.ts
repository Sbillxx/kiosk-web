export type ScreenName =
  | "welcome"
  | "payment"
  | "setup"
  | "shoot"
  | "review"
  | "processing"
  | "preview";

export type LayoutType = "strip_3" | "strip_4" | "grid_4";

export type FrameColor = "archive" | "newspaper" | "white" | "black" | "pink" | "beige" | "sage";

export type FilterType = "original" | "bw" | "vintage" | "cool";

export interface CameraStatus {
  connected: boolean;
  running: boolean;
  cameraName: string;
}

export interface VideoDeviceOption {
  value: string;
  label: string;
}

export interface PaymentOrder {
  orderId: string;
  amount: number;
  status: "pending" | "settlement" | "expired" | "cancel";
  qrUrl: string;
  qrString?: string;
  qrActionUrl?: string;
  expiryTime: string;
  mode: "midtrans_live" | "midtrans_sandbox" | "demo";
  createdAt: number;
  paidAt?: number;
}

export const FRAME_STYLE_MAP: Record<FrameColor, { bg: string; text: string; label: string; isSpecial?: boolean }> = {
  archive: { bg: "#161614", text: "#EDE5D8", label: "ARCHIVE ★", isSpecial: true },
  newspaper: { bg: "#D7CFC0", text: "#16140F", label: "KORAN PNG", isSpecial: true },
  white: { bg: "#ffffff", text: "#16140F", label: "Putih" },
  black: { bg: "#181818", text: "#F1ECE2", label: "Hitam" },
  pink: { bg: "#F7D6D0", text: "#16140F", label: "Rose" },
  beige: { bg: "#F4EBD9", text: "#16140F", label: "Krem" },
  sage: { bg: "#D8E2DC", text: "#16140F", label: "Sage" },
};

export const FILTER_CSS_MAP: Record<FilterType, string> = {
  original: "none",
  bw: "grayscale(1) contrast(1.25)",
  vintage: "sepia(0.45) contrast(1.05) saturate(0.85)",
  cool: "hue-rotate(15deg) saturate(1.1) brightness(1.03)",
};

export const SAMPLE_GRADIENTS = [
  "linear-gradient(135deg,#FF5A36,#F2D544)",
  "linear-gradient(135deg,#2B3DE0,#9DA8FF)",
  "linear-gradient(135deg,#16140F,#6B6558)",
  "linear-gradient(135deg,#FF5A36,#2B3DE0)",
];

export const STEP_LABELS: Record<ScreenName, string> = {
  welcome: "",
  payment: "01 / 04 — Pembayaran QRIS",
  setup: "02 / 04 — Pilih gaya",
  shoot: "03 / 04 — Jepret",
  review: "03 / 04 — Cek foto",
  processing: "Memproses",
  preview: "04 / 04 — Selesai",
};
