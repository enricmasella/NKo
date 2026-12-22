import { useEffect, useRef, useState } from "react";

type Detector = { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> };
type DetectorCtor = new (o: { formats: string[] }) => Detector;
export const webScanSupported = () => typeof (globalThis as { BarcodeDetector?: unknown }).BarcodeDetector === "function" && !!navigator.mediaDevices?.getUserMedia;

/** Visor de cámara para leer el QR en el navegador. La imagen nunca sale del aparato. */
export function QrScanner({ onCode, onClose }: { onCode: (v: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let stream: MediaStream | null = null, raf = 0, dead = false;
    const Ctor = (globalThis as unknown as { BarcodeDetector: DetectorCtor }).BarcodeDetector;
    const det = new Ctor({ formats: ["qr_code"] });
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (dead) return;
        const v = video.current!; v.srcObject = stream; await v.play();
        const tick = async () => {
          if (dead) return;
          const found = await det.detect(v).catch(() => []);
          const hit = found.find((f) => f.rawValue);
          if (hit) { onCode(hit.rawValue); return; }
          raf = window.setTimeout(tick, 250);
        };
        void tick();
      } catch { setErr("No se puede usar la cámara. Pega el código a mano."); }
    })();
    return () => { dead = true; clearTimeout(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [onCode]);
  return (
    <div className="qr-scan" role="dialog" aria-label="leer código QR con la cámara">
      {err ? <p className="small">{err}</p> : <video ref={video} muted playsInline aria-hidden />}
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="small muted">Apunta al QR del otro aparato.</span>
        <button className="btn sm ghost" onClick={onClose}>cerrar</button>
      </div>
    </div>
  );
}
