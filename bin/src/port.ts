#!/usr/bin/env bun
import net from "net";

interface CheckPortResult {
  port: number;
  open: boolean;
}

/**
 * Memeriksa apakah port tertentu pada host terbuka.
 * @param port Nomor port yang akan diperiksa
 * @param host Host target
 * @returns Promise yang resolve dengan status port
 */
export default function checkPort(port: number, host: string): Promise<CheckPortResult> {
  return new Promise((resolve) => {
    const socket = new net.Socket();

    // Timeout untuk koneksi
    socket.setTimeout(200);

    const finalize = (isOpen: boolean) => {
      socket.destroy();
      resolve({ port, open: isOpen });
    };

    socket.once("connect", () => finalize(true));
    socket.once("timeout", () => finalize(false));
    socket.once("error", () => finalize(false));

    socket.connect(port, host);
  });
}

/**
## 🔍 Analisis

* Masalah yang ditemukan:
  - Duplikasi kode pada `socket.destroy()` dan `resolve`.
  - Tidak ada dokumentasi fungsi.
* Code smells terdeteksi:
  - Callback anonymous yang sama diulang tiga kali.
* Peluang perbaikan:
  - Ekstraksi logika finalize untuk DRY.
  - Tambahkan komentar/documentation agar self-explanatory.

## ✨ Kode yang Direfaktor

Sudah diterapkan di atas.

## 📋 Perubahan yang Dilakukan

* Prinsip yang diterapkan: DRY, KISS, Clean Code
* Pattern yang digunakan: Callback extraction untuk pengurangan duplikasi
* Pertimbangan performa: Tidak ada perubahan signifikan, tetap ringan dan async.

## 🎯 Manfaat yang Dicapai

* Kemudahan pemeliharaan: Logika finalize berada di satu tempat
* Keterbacaan: Fungsi lebih jelas dengan dokumentasi dan nama `finalize`
* Kemudahan pengembangan: Bisa dengan mudah menambahkan logging atau metrik

## ⚡ Langkah Selanjutnya (Opsional)

* Tambahkan parameter timeout fleksibel
* Gunakan TypeScript enums untuk status port jika diperlukan
*/
