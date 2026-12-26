# DocMark

DocMark menambahkan watermark ke PDF, JPG, JPEG, dan PNG langsung di browser. File pengguna diproses di perangkat dan hanya disimpan ketika pengguna mengunduh hasilnya.

## Menjalankan aplikasi

Gunakan Node.js 22.13 atau lebih baru.

```bash
npm install
npm run dev
```

Buka [localhost:3000](http://localhost:3000). Untuk hosting statis, jalankan `npm run build` dan sajikan direktori `out/` sebagai root situs. Perintah `dev` dan `build` menyiapkan aset PDF.js lokal secara otomatis.

## Cara pakai

1. Seret satu dokumen ke area unggah atau klik **Pilih file**. Batas ukuran file adalah 100 MB. Gambar dapat berukuran hingga 40 megapiksel dan 16.384 piksel per sisi.
2. Pilih pola watermark, isi teks, dan sesuaikan tampilannya. Gunakan kontrol pratinjau untuk memperbesar tampilan atau berpindah halaman PDF. Di perangkat seluler, buka panel **Pengaturan**.
3. Klik **Unduh hasil**. PDF diproses pada semua halaman. Untuk gambar, pilih PNG atau JPEG. Nama file hasil berakhiran `-watermarked`.

Gunakan ikon bulan atau matahari di header untuk mengganti tema. DocMark mengikuti tema sistem sampai Anda memilih tema secara manual. Pilihan tema disimpan di browser.

Watermark PDF ditanam dalam konten setiap halaman sebagai cap transparan. Ukuran, orientasi, dan konten asli halaman dipertahankan tanpa meraster seluruh PDF. Buka kunci PDF berpassword sebelum menggunakannya di DocMark.

## Struktur kode

- `app/` berisi rute Next.js dan gaya aplikasi.
- `components/` berisi editor, kontrol shadcn/ui, pratinjau, serta panel pengaturan.
- `lib/documents.ts` menangani validasi, pembacaan file, dan ekspor gambar.
- `lib/watermark.ts` dan `lib/watermark-canvas.ts` memuat perhitungan tata letak dan perenderan watermark.
- `lib/pdf-export.worker.ts` menanam watermark ke halaman PDF di Web Worker.

Jalankan `npm run lint` dan `npm run typecheck` untuk memeriksa kode.
