# scrip

Koleksi skrip utiliti untuk Tukuk-OS — backup, restore, monitoring, dan automasi operasi.

## Fail Utama

| Fail | Fungsi |
|------|--------|
| `auto-update.sh` | Auto-update + sync ke tukuk-pages |
| `backup-b2.sh` | Backup ke Backblaze B2 |
| `backup-data.sh` | Backup data folder |
| `backup-meili.sh` | Backup Meilisearch data |
| `restore-meili.sh` | Restore Meilisearch dari backup |
| `selfheal-access.sh` | Auto-fix permission masalah |
| `watchdog.sh` | Monitor servis dan restart jika down |
| `cf-semak-tunnel.sh` | Semak status Cloudflare Tunnel |
| `sync-to-pages.sh` | Sync homepage ke tukuk-pages GitHub |
| `public-canary.sh` | Canary test untuk public endpoints |

## Cara Guna

```bash
# Jalankan backup
bash backup-data.sh

# Semak tunnel
bash cf-semak-tunnel.sh

# Selfheal (fix permissions)
bash selfheal-access.sh
```

## Hubungan

Skrip-skrip ini digunakan oleh:
- `/opt/tukuk-os/scripts/` — sumber utama
- `tukuk-scripts` — mirror lengkap semua skrip
- `tukuk-deploy` — deployment pipeline
