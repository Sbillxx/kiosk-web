# Indeks & Arsitektur Proyek Next.js (`kiosk-web/`)

**Konsep:** *"Next.js as the Brain (Port 3000), Python as the Muscle (Port 5000)"*  
**Tanggal:** 18 November 2026  
**Lokasi Proyek:** `a:\vscode\canon7d-detected\kiosk-web\`

---

## 1. Gambaran Umum

Proyek **`kiosk-web/`** dibangun menggunakan **Next.js 15 (App Router) + React 19 + TypeScript** — sekitar **85% strukturnya sama persis dengan proyek web Next.js standar**, ditambah **15% integrasi lokal khusus Kiosk** untuk menghubungkan UI modern & Midtrans QRIS ke backend hardware Python (`app.py`) **tanpa mengubah satu baris pun file Python (`.py`)**.

---

## 2. Indeks Struktur Folder & File

```text
kiosk-web/
├── next.config.mjs                         # [KUNCI] Proxy rewrites ke Python Flask (:5000) tanpa CORS
├── package.json                            # Dependensi Next.js 15, React 19, TypeScript, qrcode
├── tsconfig.json                           # Konfigurasi TypeScript (@/* -> ./src/*)
├── .env.example                            # Template environment variables
├── .env.local                              # Konfigurasi aktif (harga sesi, Midtrans Key, URL Python)
└── src/
    ├── types/
    │   └── kiosk.ts                        # Shared TypeScript interfaces & konstanta tema/layout
    ├── lib/
    │   ├── audio.ts                        # Web Audio API synthesizer (beep 3-2-1, shutter, paid chime, buzzer)
    │   └── paymentStore.ts                 # Midtrans Core API QRIS + Singleton SSE EventEmitter (globalThis)
    ├── components/                         # 8 Komponen React Modular (Neo-Brutalist Swiss Grid)
    │   ├── PhotoboxKiosk.tsx               # State machine utama: timer 3 menit, WebRTC HDMI, SSE, hardware fetch
    │   ├── TopBar.tsx                      # Header logo, step indicator, status kamera / sisa waktu
    │   ├── WelcomeScreen.tsx               # Layar 1: Main / Standby
    │   ├── PaymentScreen.tsx               # Layar 2: QRIS Dinamis + Status SSE + Simulasi Bayar
    │   ├── SetupScreen.tsx                 # Layar 3: Layout, Warna Frame, Filter, Judul + Pratinjau Strip Live
    │   ├── ShootScreen.tsx                 # Layar 4: Live View 60 FPS besar touchscreen + Countdown + Slot Foto
    │   ├── ReviewScreen.tsx                # Layar 5: Cek Foto & Selective Retake per slot
    │   ├── ProcessingScreen.tsx            # Layar 6: Animasi progress bar 8-blok & checklist
    │   └── ResultScreen.tsx                # Layar 7: Strip final miring + QR Download + Filter Live + Cetak
    └── app/
        ├── layout.tsx                      # Root layout + Google Fonts (Space Grotesk & IBM Plex Mono)
        ├── globals.css                     # Stylesheet Neo-Brutalist Swiss Grid full-viewport
        ├── page.tsx                        # Entry route Kiosk (http://localhost:3000)
        ├── download/[sessionId]/page.tsx   # Halaman mobile download pelanggan (scan QR)
        └── api/payment/                    # Backend API internal milik Next.js (Midtrans & Real-time SSE)
            ├── create/route.ts             # POST buat order QRIS (Midtrans Core API atau Demo Mode)
            ├── webhook/route.ts            # POST terima HTTP Notification Midtrans + verifikasi SHA-512
            ├── events/[orderId]/route.ts   # GET stream Server-Sent Events (SSE) push status lunas < 50ms
            ├── status/[orderId]/route.ts   # GET fallback status order
            └── simulate/route.ts           # POST simulasi pembayaran sukses untuk testing lokal
```

---

## 3. Pemisahan 3 Jalur Integrasi (Video Card vs Next.js vs Python)

Sistem memisahkan tugas menjadi **3 jalur terpisah** agar live preview tetap 60 FPS tanpa lag sekaligus aman mengendalikan hardware fisik:

```mermaid
flowchart LR
    subgraph BROWSER["Browser Kiosk (http://localhost:3000)"]
        UI["React UI (PhotoboxKiosk.tsx)"]
    end

    subgraph HW_VIDEO["Jalur 1: Video Card (Langsung di Browser)"]
        EZCAP["HDMI Capture Card (ezcap 60 FPS)"]
    end

    subgraph NEXT["Jalur 2: Next.js Server (:3000)"]
        PAY["API Payment (/api/payment/*)<br/>Midtrans QRIS + Webhook + SSE"]
        PROXY["Proxy Rewrites (next.config.mjs)<br/>/api/hardware/* & /captures/*"]
        DL["Mobile Download<br/>/download/[sessionId]"]
    end

    subgraph PYTHON["Jalur 3: Python Flask (:5000) — Untouched"]
        FLASK["app.py + photostrip.py"]
        DCC["digiCamControl (:5513) -> Canon 7D"]
        PRINTER["Windows Print Spooler"]
        DISK["Folder captures/ (RAW, Strips, QR)"]
    end

    EZCAP -- "WebRTC getUserMedia (0 Lag)" --> UI
    UI -- "POST /api/payment/create & SSE" --> PAY
    UI -- "POST /api/hardware/*" --> PROXY
    PROXY -- "HTTP Localhost" --> FLASK
    FLASK --> DCC
    FLASK --> PRINTER
    FLASK --> DISK
    DL -. "Read-only fs" .-> DISK
```

### Rincian Pemetaan Proxy (`next.config.mjs`)
| Endpoint yang Dipanggil Next.js | Diteruskan Otomatis ke Python Flask (`:5000`) | Tugas Hardware |
|---|---|---|
| `GET /api/hardware/status` | `GET http://127.0.0.1:5000/api/status` | Cek status Canon 7D & digiCamControl |
| `POST /api/hardware/start-session` | `POST http://127.0.0.1:5000/api/start-session` | Buat folder sesi & set folder digiCamControl |
| `POST /api/hardware/capture` | `POST http://127.0.0.1:5000/api/capture` | Trigger shutter Canon 7D & tunggu transfer JPG |
| `POST /api/hardware/generate-strip` | `POST http://127.0.0.1:5000/api/generate-strip` | Susun photo strip 300 DPI (Pillow) + QR download |
| `POST /api/hardware/print` | `POST http://127.0.0.1:5000/api/print` | Cetak strip via Windows Print Spooler |
| `GET /captures/*` | `GET http://127.0.0.1:5000/captures/*` | Serve gambar foto RAW, strip jadi, dan PNG QR |

> **Penting:** Video Card HDMI (`ezcap Game Link RAW`) **tidak** melewati Python maupun server Next.js. React di browser membaca perangkat UVC DirectShow secara langsung via `navigator.mediaDevices.getUserMedia()`.

---

## 4. Perbandingan: Next.js Web Biasa vs Next.js Kiosk (`kiosk-web/`)

| Aspek | Next.js Web Biasa (Cloud / Vercel) | Next.js Kiosk (`kiosk-web/`) |
|---|---|---|
| **App Router, React, TypeScript** | Standar Next.js | **Identik 100%** |
| **API Routes (`src/app/api/`)** | Database, Auth, Payment Gateway | **Identik**, digunakan untuk Midtrans QRIS & Webhook |
| **Jembatan Hardware Lokal** | Tidak ada | **Khusus Kiosk:** `rewrites()` di `next.config.mjs` mem-proxy request hardware ke Python `:5000` (bebas CORS, cukup 1 ngrok) |
| **Real-time Push (SSE)** | Serverless (memori tidak persisten antar request) | **Khusus Kiosk:** Berjalan sebagai Node server persisten (`npm run start`), memakai singleton `globalThis.__paymentEvents` untuk push status lunas < 50 ms |
| **Akses File Disk Lokal** | Tidak membaca disk lokal | **Khusus Kiosk:** Halaman `/download/[sessionId]` membaca folder `../captures/` milik Python secara *read-only* |

---

## 5. Perbandingan Workflow: Sebelum (Python Native) vs Sekarang (Next.js + Python)

### Bagian Workflow yang Tetap Sama (Diwarisi 100%)
1. **Live Preview 60 FPS:** Tetap membaca `ezcap` HDMI langsung via WebRTC + fitur *Flip Normal / Mode Cermin*.
2. **Alur Sesi 3 Menit:** Timer global 180 detik, jepret manual (klik tombol `JEPRET` atau tekan `Spasi`) + countdown kuning `3.. 2.. 1..` + suara beep/shutter + instant preview foto HD.
3. **Selective Retake & Auto-Lock:** Bisa ulangi foto per kotak selama waktu masih ada; tombol ulangi otomatis terkunci saat timer habis.
4. **Eksekusi Hardware Python:** Seluruh perintah digiCamControl, render strip 300 DPI (`photostrip.py`), dan cetak printer Windows tetap ditangani oleh `app.py` tanpa modifikasi.

### Bagian Workflow yang Berubah / Ditambahkan di Next.js
1. **Pintu Masuk Baru (`port 3000`):** Pelanggan berinteraksi di `http://localhost:3000` (Next.js), sementara Python (`port 5000`) fokus bekerja di latar belakang sebagai hardware agent.
2. **UI Modular React:** Menggantikan struktur monolitik `templates/index.html` + `static/js/app.js` menjadi 8 komponen React TypeScript terpisah.
3. **Gerbang Pembayaran QRIS + SSE Real-Time:** Menambahkan layar **QRIS Payment** (`PaymentScreen.tsx`) sebelum halaman Setup — mendukung Midtrans Core API sungguhan maupun **Demo Mode** (`SIMULASI BAYAR LUNAS ⚡`) lengkap dengan pre-warming kamera saat layar QR tampil.

---

## 6. Cara Menjalankan Sistem Lengkap

Pastikan **2 service lokal** berjalan bersamaan di PC booth:

```powershell
# Terminal 1 — Python "The Muscle" (Port 5000)
python app.py

# Terminal 2 — Next.js "The Brain" (Port 3000)
cd kiosk-web
npm run build
npm run start
```

* **Akses Kiosk Touchscreen:** `http://localhost:3000`
* **Webhook Midtrans (via ngrok ke port 3000):** `https://<domain-ngrok>/api/payment/webhook`
* **Toggle Bar Preview 7 Halaman:** Tekan `Alt + P` di browser.
