"use client";

/**
 * Escáner EAN-13 con cámara. Usa BarcodeDetector; donde no existe (Safari/iOS,
 * Firefox) carga @zxing/library. La entrada manual está siempre disponible.
 */
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { validateEAN13 } from "@/lib/ean13";
import { CloseIcon } from "./Icons";

type Decoder = (video: HTMLVideoElement) => Promise<string | null>;

interface NativeDetector {
  new (options: { formats: string[] }): {
    detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
  };
  getSupportedFormats(): Promise<string[]>;
}

async function createDecoder(): Promise<Decoder> {
  const Native = (window as unknown as { BarcodeDetector?: NativeDetector }).BarcodeDetector;
  if (Native && (await Native.getSupportedFormats()).includes("ean_13")) {
    const detector = new Native({ formats: ["ean_13"] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  }

  const { BinaryBitmap, EAN13Reader, HTMLCanvasElementLuminanceSource, HybridBinarizer } =
    await import("@zxing/library");
  const reader = new EAN13Reader();
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true })!;

  return async (video) => {
    // Solo la franja central, que es donde está la guía.
    const width = video.videoWidth;
    const height = Math.round(video.videoHeight * 0.4);
    if (!width || !height) return null;
    canvas.width = width;
    canvas.height = height;
    context.drawImage(video, 0, (video.videoHeight - height) / 2, width, height, 0, 0, width, height);
    try {
      const source = new HTMLCanvasElementLuminanceSource(canvas);
      return reader.decode(new BinaryBitmap(new HybridBinarizer(source))).getText();
    } catch {
      return null; // Sin código en este fotograma.
    }
  };
}

export function BarcodeScanner({
  onDetect,
  onClose,
}: {
  onDetect: (ean13: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("Abriendo cámara…");
  const [manual, setManual] = useState("");
  const detected = useEffectEvent(onDetect);

  useEffect(() => {
    dialog.current?.showModal();
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMessage("La cámara requiere HTTPS. Escribe el código.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
        });
        const element = video.current;
        if (stopped || !element) return stream.getTracks().forEach((t) => t.stop());
        element.srcObject = stream;
        await element.play();
        const decode = await createDecoder();
        setMessage("Centra el código de barras en el recuadro.");

        const tick = async () => {
          const code = await decode(element).catch(() => null);
          if (stopped) return;
          if (code && validateEAN13(code)) {
            navigator.vibrate?.(60);
            detected(code);
          } else {
            timer = setTimeout(tick, 150);
          }
        };
        void tick();
      } catch {
        if (!stopped) setMessage("No se pudo usar la cámara. Escribe el código.");
      }
    }
    void start();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const valid = validateEAN13(manual);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label="Escanear código de barras"
      className="sheet m-auto w-[min(28rem,calc(100%-2rem))] rounded-card bg-canvas p-4 text-ink shadow-card"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Escanear EAN-13</h2>
        <button type="button" onClick={onClose} className="btn-icon" aria-label="Cerrar">
          <CloseIcon />
        </button>
      </div>
      <div className="relative mt-3 aspect-[4/3] overflow-hidden rounded-xl bg-ink">
        <video ref={video} muted playsInline className="size-full object-cover" />
        <div aria-hidden className="absolute inset-x-8 top-[30%] bottom-[30%] rounded-lg border-2 border-white/80" />
      </div>
      <p role="status" className="mt-2 text-sm text-muted">{message}</p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) onDetect(manual);
        }}
      >
        <input
          value={manual}
          onChange={(e) => setManual(e.target.value.replace(/\D/g, "").slice(0, 13))}
          inputMode="numeric"
          placeholder="13 dígitos"
          aria-label="Código EAN-13"
          className="field min-w-0 flex-1 tabular-nums"
        />
        <button type="submit" disabled={!valid} className="btn-primary">Buscar</button>
      </form>
      {manual.length === 13 && !valid && (
        <p className="mt-1 text-sm text-danger">El dígito verificador no coincide.</p>
      )}
    </dialog>
  );
}
