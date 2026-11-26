"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const NAMA_EVENT = "haribesar-toast";

/**
 * Toast tanpa pustaka. Dipanggil dari mana saja, termasuk dari kode non-React,
 * karena hanya mengirim event di window.
 */
export function toast(pesan: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(NAMA_EVENT, { detail: pesan }));
}

type Pesan = { id: number; teks: string };

export function ToastHost() {
  const [daftar, setDaftar] = useState<Pesan[]>([]);

  useEffect(() => {
    let urut = 0;
    function dengar(e: Event) {
      const teks = (e as CustomEvent<string>).detail;
      if (!teks) return;
      const id = ++urut;
      setDaftar((lama) => [...lama, { id, teks }]);
      setTimeout(() => setDaftar((lama) => lama.filter((p) => p.id !== id)), 3000);
    }
    window.addEventListener(NAMA_EVENT, dengar);
    return () => window.removeEventListener(NAMA_EVENT, dengar);
  }, []);

  if (daftar.length === 0) return null;

  return (
    <div className="toast-host" role="status" aria-live="polite">
      {daftar.map((p) => (
        <div key={p.id} className="toast">
          {p.teks}
        </div>
      ))}
    </div>
  );
}

/**
 * Dialog konfirmasi memakai elemen `<dialog>` bawaan, bukan pustaka modal.
 * Alasannya: Escape, fokus terkunci, dan lapisan atas sudah ditangani browser.
 *
 * Tombol "ya" memakai gaya utama karena dialog adalah permukaannya sendiri:
 * di dalam dialog tidak ada tombol utama lain, dan pemanggilnya sudah
 * menyesuaikan (misalnya "Ya, tandai semua" pada dialog tandai undangan).
 */
export function DialogKonfirmasi({
  buka,
  judul,
  isi,
  tombolYa,
  onTutup,
  onYa,
  sedangJalan,
  bahaya,
}: {
  buka: boolean;
  judul: string;
  isi: string;
  tombolYa: string;
  onTutup: () => void;
  onYa: () => void;
  sedangJalan?: boolean;
  /** Isi dialog menghapus atau membatalkan yang tidak bisa dikembalikan. */
  bahaya?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (buka) {
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [buka]);

  return (
    <dialog
      ref={ref}
      className="dialog"
      onCancel={(e) => {
        e.preventDefault();
        onTutup();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onTutup();
      }}
    >
      <h2>{judul}</h2>
      <p>{isi}</p>
      <div className="dialog-tombol">
        <button type="button" className="tombol tombol-sekunder" onClick={onTutup}>
          Batal
        </button>
        <button
          type="button"
          className={bahaya ? "tombol tombol-hapus-ya" : "tombol tombol-utama"}
          onClick={onYa}
          disabled={sedangJalan}
        >
          {sedangJalan ? "Sebentar…" : tombolYa}
        </button>
      </div>
    </dialog>
  );
}

/**
 * Portal ke body untuk semua lapisan yang menutup layar.
 *
 * Tanpa portal, lapisan ini hidup di dalam `.isi-app` yang punya
 * `position: relative; z-index: 1`. Itu membuat konteks tumpukan sendiri, jadi
 * `z-index: 65` di dalamnya tidak pernah menang atas `.nav-bawah` yang
 * `z-index: 40` di luar. Akibatnya bilah bawah menutupi tombol di dalam lembar,
 * dan di layar Tamu tombol "Tampilkan" benar-benar tidak bisa ditekan.
 * Dipindah ke body, lapisan ini kembali bersaing di tingkat akar.
 *
 * `siap` menunggu satu efek supaya `document` hanya disentuh di peramban dan
 * render server tetap kosong.
 */
function usePortalSiap() {
  const [siap, setSiap] = useState(false);
  useEffect(() => setSiap(true), []);
  return siap;
}

/** Panel geser dari bawah di HP, dialog di layar lebar. Satu bentuk saja. */
export function Lembar({
  buka,
  judul,
  onTutup,
  children,
}: {
  buka: boolean;
  judul: string;
  onTutup: () => void;
  children: ReactNode;
}) {
  const siap = usePortalSiap();

  useEffect(() => {
    if (!buka) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onTutup();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [buka, onTutup]);

  if (!buka || !siap) return null;
  return createPortal(
    <div className="lembar-lapis" role="presentation" onClick={onTutup}>
      <div
        className="lembar"
        role="dialog"
        aria-modal="true"
        aria-label={judul}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="lembar-kepala">
          <h2>{judul}</h2>
          <button type="button" className="ikon-tombol" onClick={onTutup} aria-label="Tutup">
            <span aria-hidden="true">{"\u00D7"}</span>
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
