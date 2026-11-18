"use client";

import { useEffect, useState } from "react";

const CHECKLIST_ITEMS = [
  "Foto tersimpan",
  "QR code dibuat",
  "Menyusun strip + filter",
  "Siap cetak dan unduh",
];

export default function ProcessingScreen() {
  const [step, setStep] = useState(1);

  useEffect(() => {
    const id = setInterval(() => {
      setStep((prev) => (prev < 8 ? prev + 1 : 5));
    }, 360);
    return () => clearInterval(id);
  }, []);

  return (
    <section className="screen">
      <div className="proses-body">
        <div className="proses-left">
          <div className="m g" style={{ marginBottom: 16 }}>
            Sebentar, hampir jadi
          </div>
          <h1 className="proses-h1">
            Menyusun<br />
            strip <span className="hl">kamu…</span>
          </h1>

          <div className="proses-bar">
            {Array.from({ length: 8 }).map((_, i) => (
              <i
                key={i}
                className={i < step - 1 ? "done" : i === step - 1 ? "curr" : ""}
              />
            ))}
          </div>

          <div className="m proses-meta">
            <span>Langkah {step} dari 8</span>
            <span className="g">Jangan tinggalkan layar</span>
          </div>

          <div className="m proses-checklist">
            {CHECKLIST_ITEMS.map((label, i) => {
              const idx = i + 1;
              if (step >= idx * 2) {
                return <div key={label}>[x] {label}</div>;
              }
              if (step >= idx * 2 - 1) {
                return (
                  <div key={label} className="active-step">
                    [•] {label}
                  </div>
                );
              }
              return (
                <div key={label} className="g">
                  [ ] {label}
                </div>
              );
            })}
          </div>
        </div>

        <div className="proses-right">
          <div className="proses-strip-wrap">
            <div className="tape tape-proses" />
            <div className="st">
              <b className="h" style={{ height: 126 }} />
              <b className="h" style={{ height: 126 }} />
              <b className="h" style={{ height: 126 }} />
              <div className="m g">Menunggu…</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
