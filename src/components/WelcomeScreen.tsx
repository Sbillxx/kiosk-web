"use client";

interface WelcomeScreenProps {
  dateStr: string;
  onStart: () => void;
}

export default function WelcomeScreen({ dateStr, onStart }: WelcomeScreenProps) {
  return (
    <section className="screen">
      <div className="main-body">
        <div className="main-left">
          <div className="m g main-eyebrow">Sesi baru · Layar sentuh · 180 detik</div>
          <h1 className="main-h1">
            Gaya.<br />
            <span className="hl-wide">Jepret.</span><br />
            Bawa pulang.
          </h1>
          <p className="g main-sub">
            Tiga pose, satu strip. Bayar QRIS instan, cetak langsung atau unduh lewat QR.
          </p>
          <button className="b" type="button" onClick={onStart}>
            <span>MULAI SESI</span>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="M4 12h16m-6-6 6 6-6 6" />
            </svg>
          </button>
        </div>

        <div className="main-right">
          <div className="welcome-strip-wrap">
            <div className="tape tape-welcome" />
            <div className="st">
              <b style={{ height: 142, background: "linear-gradient(135deg,#FF5A36,#F2D544)" }} />
              <b style={{ height: 142, background: "linear-gradient(135deg,#2B3DE0,#9DA8FF)" }} />
              <b style={{ height: 142, background: "linear-gradient(135deg,#16140F,#6B6558)" }} />
              <div className="m strip-foot">
                <span>Photobox Studio</span>
                <span className="g">{dateStr}</span>
              </div>
            </div>
            <div className="m blue-sticker">
              3 foto<br />1 strip
            </div>
          </div>
        </div>
      </div>

      <div className="m main-ticker">
        <span>QRIS Instan</span>
        <span>Strip 3 foto</span>
        <span>Grid 4</span>
        <span>5 warna bingkai</span>
        <span>4 filter</span>
        <span>Cetak &amp; QR</span>
      </div>
    </section>
  );
}
