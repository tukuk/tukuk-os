# Tukuk-OS

**Tukuk-OS** ialah projek portal web berasaskan Node.js yang menggabungkan carian, kandungan, alat web dan beberapa aplikasi dalam satu repositori. Ia turut menyediakan antara muka desktop berasaskan Electron. Ciri yang menggunakan perkhidmatan luaran mungkin memerlukan konfigurasi, kunci API atau akaun pembekal.

> README ini ialah panduan pengenalan dan pembangunan. Ia bukan rekod status production atau jaminan semua integrasi tersedia di setiap pemasangan.

## Kandungan

- [Ciri utama](#ciri-utama)
- [Keperluan](#keperluan)
- [Jalankan secara tempatan](#jalankan-secara-tempatan)
- [Konfigurasi](#konfigurasi)
- [Ujian dan arahan pembangunan](#ujian-dan-arahan-pembangunan)
- [Struktur projek](#struktur-projek)
- [Pemasangan pada server](#pemasangan-pada-server)
- [Keselamatan sebelum commit atau push](#keselamatan-sebelum-commit-atau-push)
- [Lesen](#lesen)

## Ciri utama

- **Carian web dan pengindeksan** — menggunakan Meilisearch untuk carian dan komponen crawler untuk mengumpul kandungan yang dibenarkan.
- **Jawapan AI** — sokongan backend AI pilihan; keupayaan dan kos bergantung pada penyedia yang dikonfigurasi. Sesetengah fungsi mempunyai mod fallback.
- **Aplikasi dan alat web** — halaman kandungan, utiliti, studio web, katalog aplikasi/permainan dan ruang penerbitan.
- **T Chat** — aplikasi pemesejan web dengan backend sendiri; ciri panggilan dan pemberitahuan bergantung pada sokongan pelayar serta konfigurasi rangkaian.
- **Halaman data langsung** — termasuk cuaca/peta dan kandungan sains; data, had penggunaan dan ketersediaan tertakluk pada penyedia masing-masing.
- **Aplikasi desktop** — pembungkus Electron untuk sistem pengendalian yang disokong oleh Electron Builder.

Senarai ini menerangkan skop kod, bukan jaminan bahawa setiap ciri diaktifkan, diselenggara oleh pihak ketiga secara percuma, atau tersedia pada setiap deployment.

## Keperluan

- Node.js dan npm yang serasi dengan dependencies dalam `package.json`.
- Meilisearch disyorkan untuk fungsi carian dan pengindeksan penuh. Aplikasi mungkin masuk mod fallback jika perkhidmatan carian tidak tersedia.
- Sambungan internet hanya diperlukan untuk pemasangan dependencies dan ciri yang mengambil data daripada perkhidmatan luaran.

## Jalankan secara tempatan

```bash
git clone https://github.com/tukuk/tukuk-os.git
cd tukuk-os
npm install
npm start
```

Buka `http://localhost:3000`. Port lalai ialah `3000`; ia boleh diubah menggunakan `PORT`.

**Perhatian:** `npm install` menjalankan skrip `postinstall` projek. Skrip itu boleh menyemak kemas kini Git dan menjalankan persediaan automatik dalam keadaan tertentu, khususnya pemasangan di direktori server projek atau apabila `TUKUK_AUTO_SETUP=1`. Semak `scripts/pull-before-install.sh` dan `scripts/setup-all.sh` sebelum memasangnya pada mesin yang mengendalikan perkhidmatan lain.

Untuk debugging tanpa supervisor, gunakan `npm run dev`. Untuk server pembangunan dengan supervisor restart, gunakan `npm start`.

## Konfigurasi

Konfigurasi boleh dibekalkan melalui environment variables atau fail `.env` di akar projek. Nilai environment sedia ada mengatasi `.env`, dan nilai lalai kod digunakan jika tiada nilai ditetapkan. `KILO_ENV_FILE` boleh digunakan untuk memilih fail konfigurasi alternatif.

Contoh nilai pembangunan (gantikan placeholder dan simpan rahsia hanya secara setempat):

```dotenv
HOST=127.0.0.1
PORT=3000
MEILI_HOST=http://127.0.0.1:7700
MEILI_MASTER_KEY=<kunci-meilisearch-setempat>
API_KEY=<kunci-api-rawak>
```

Gunakan hanya kunci yang anda cipta atau dibenarkan untuk digunakan. Tetapkan kunci API bagi mana-mana route perubahan data yang digunakan; jangan dedahkan endpoint pentadbiran kepada Internet tanpa konfigurasi keselamatan yang sesuai. Jangan masukkan kata laluan, token, kunci peribadi atau service-account JSON ke Git.

Sediakan dan jalankan Meilisearch secara berasingan jika anda perlukan carian penuh. Semak `src/config.js` untuk nama pilihan konfigurasi lain; integrasi luar yang digunakan oleh ciri tertentu mungkin mempunyai tetapan tambahan.

## Ujian dan arahan pembangunan

```bash
npm test          # semua ujian Node.js
npm run lint      # pemeriksaan lint projek
npm run build     # semakan ringkas: aset web disajikan terus, tiada bundler utama
```

Arahan berguna lain:

| Arahan | Tujuan |
|---|---|
| `npm start` | Jalankan server pembangunan dengan supervisor. |
| `npm run dev` | Jalankan `node index.js` secara terus. |
| `npm run desktop:dev` | Jalankan aplikasi desktop Electron untuk pembangunan. |
| `npm run dist:linux` | Bina pakej desktop Linux melalui Electron Builder. |
| `npm run setup` | Persediaan server; boleh memerlukan `sudo` dan mengubah konfigurasi sistem. Baca skrip dahulu. |

## Struktur projek

| Laluan | Kandungan |
|---|---|
| `src/` | Server Express, konfigurasi dan modul backend. |
| `public/` | Halaman, gaya, skrip dan aset web yang disajikan. |
| `test/` | Ujian automatik menggunakan `node:test`. |
| `scripts/` | Skrip pembangunan, pemasangan, penyelenggaraan dan automasi. |
| `deploy/` | Templat serta bahan deployment server. |
| `desktop/` | Aplikasi Electron. |
| `apps/`, `content/`, `generated/` | Aplikasi, kandungan dan bahan terjana yang digunakan oleh projek. |
| `package.json` | Dependencies dan arahan npm projek. |

## Pemasangan pada server

Skrip deployment boleh memasang pakej sistem, mengubah konfigurasi host dan mengurus servis. Ia bukan langkah yang diperlukan untuk pembangunan tempatan. Sebelum menggunakannya:

1. Semak skrip yang akan dijalankan dan keperluan OS/akses pentadbir.
2. Sediakan konfigurasi dan rahsia di luar Git.
3. Pastikan anda mempunyai sandaran serta laluan rollback.
4. Gunakan panduan operasi yang disimpan secara setempat oleh pentadbir; fail konfigurasi server tidak diterbitkan bersama repositori awam.

Ketersediaan route awam, DNS, tunnel dan servis pihak ketiga perlu disahkan berasingan; dokumentasi ini tidak mendakwa deployment sudah selesai.

## GitHub Actions dan laman `github.tukuk.org`

GitHub Actions menjalankan ujian pembinaan Pages dan pemeriksaan kebersihan repositori pada push dan pull request ke `main`, kemudian menerbitkan laman statik selepas ujian lulus. Workflow membina kandungan daripada `public/` sahaja melalui `npm run pages:build`; backend Node.js, konfigurasi server dan data runtime tidak diterbitkan sebagai laman statik. Build menambah `CNAME` untuk `github.tukuk.org` dan menghala permintaan API terpilih ke `https://tukuk.org`.

Workflow Pages ini sengaja tidak menjalankan suite backend penuh: pemeriksa skop `npm run lint` kini menghasilkan ralat parser palsu pada HTML/vendor/module, dan `npm test` tidak tamat dalam had 10 minit pada pemeriksaan setempat. Semakan aplikasi penuh perlu diperbaiki dan ditambah berasingan sebelum menjadikan hasil CI ini sebagai pengesahan keseluruhan backend.

Untuk mengaktifkan Pages, pilih **Settings → Pages → Build and deployment → GitHub Actions** dalam repositori. Pastikan DNS/domain di GitHub dan Cloudflare menunjuk ke destinasi yang dipaparkan GitHub sebelum mengalihkan trafik; Pages tidak menggantikan backend `tukuk.org`.

## Keselamatan sebelum commit atau push

Repositori ini mengandungi konfigurasi dan bahan operasi yang perlu diaudit sebelum diterbitkan. Nama seperti `example`, `sample` atau `template` **tidak membuktikan** sesuatu fail bebas rahsia. Sebelum menyediakan commit:

- Semak semua fail yang akan dimasukkan, termasuk fail tidak dijejak dan fail konfigurasi.
- Pastikan kunci API, token, kata laluan, sijil, private key, fail service account, dump, log dan data runtime tidak termasuk.
- Semak `.gitignore`, tetapi jangan anggap ia melindungi fail yang telah dijejak atau sudah di-stage.
- Stage fail secara khusus, kemudian semak `git status` dan kandungan staged diff sebelum commit.
- Jika rahsia pernah diterbitkan, anggap ia terdedah: batalkan atau putarkan credential melalui pembekalnya. Memadamkannya dalam commit baharu sahaja tidak mengeluarkannya daripada sejarah Git.

Jangan gunakan `git add .` atau `git add -A` sebelum audit repositori ini selesai.

## Lesen

`package.json` menyatakan lesen projek sebagai ISC. Dependencies, model, kandungan dan aset pihak ketiga mungkin mempunyai lesen berasingan; semak notis masing-masing sebelum pengedaran semula.
