/**
 * muzik-index.js — Meilisearch index untuk muzik (preview sahaja, 100% gratis).
 *
 * Filosofi storaj rendah:
 *   - Tiada fail audio dimuat turun atau disimpan di server.
 *   - Simpan sahaja metadata (judul, penyanyi, album, gambar, duration) +
 *     preview URL dari iTunes (gratis, 30 saat).
 *   - Pelanggan main preview melalui <audio> HTML biasa; server hanya
 *     menyimpan ringkasan JSON kecil di Meilisearch.
 *
 * Sumber data: data/muzik-charts.json (chart muzik Apple, mas kini) +
 * iTunes Search API (preview URL terkini).
 */

const fs = require('fs');
const path = require('path');
const { client, health, ensureIndex, settings: meiliSettings, indexName: webIndexName, waitForTask } = require('./meili');
const config = require('./config');

const MUZIK_INDEX = 'muzik';
const CHARTS_FILE = path.join(__dirname, '..', 'data', 'muzik-charts.json');

/** Settings Meilisearch untuk muzik — ringkas, cepat, storaj rendah. */
function muzikSettings() {
  return {
    searchableAttributes: ['title', 'artist', 'album', 'genre'],
    displayedAttributes: [
      'id', 'title', 'artist', 'album', 'genre', 'releaseDate',
      'artwork', 'preview', 'duration', 'durationSec', 'url', 'source', 'rank', 'cc'
    ],
    filterableAttributes: ['genre', 'cc', 'releaseDate'],
    sortableAttributes: ['releaseDate', 'title', 'rank'],
    rankingRules: [
      'exactness',
      'words',
      'typo',
      'proximity',
      'attribute',
      'releaseDate:desc',
      'rank:asc'
    ],
    stopWords: [],
    synonyms: {},
    typoTolerance: { enabled: true, minWordSizeForTypos: { oneTypo: 4, twoTypos: 8 } },
    faceting: { maxValuesPerFacet: 50, sortFacetValuesBy: { '*': 'count' } },
    pagination: { maxTotalHits: 2000 },
    searchCutoffMs: 1500
  };
}

/** Baca muzik-charts.json dan normalisasi ke dokumen Meilisearch. */
function loadCharts() {
  try {
    const raw = fs.readFileSync(CHARTS_FILE, 'utf8');
    const data = JSON.parse(raw);
    const docs = [];

    for (const [key, chart] of Object.entries(data || {})) {
      const cc = chart.cc || key.split(':')[1] || 'us';
      const rows = chart.rows || [];
      let rank = 0;
      for (const row of rows) {
        rank += 1;
        docs.push({
          id: `muzik-${row.id || chart.cc}-${rank}`,
          title: row.name || '',
          artist: row.artist || '',
          album: row.album || '',
          genre: row.genre || '',
          releaseDate: row.releaseDate || '',
          artwork: row.artwork || '',
          preview: '', // diisi lepas melalui iTunes jika ada
          duration: '',
          durationSec: 0,
          url: row.url || '',
          source: 'apple-music-chart',
          rank,
          cc
        });
      }
    }
    return docs;
  } catch (err) {
    console.error('[muzik-index] gagal baca muzik-charts.json:', err.message);
    return [];
  }
}

/** Pastikan index muzik wujud + setting diterapkan. */
async function ensureMuzikIndex({ logger = console } = {}) {
  const idx = client.index(MUZIK_INDEX);
  if (!client.isReal) {
    logger.log(`[muzik-index] mock index (no real client): "${MUZIK_INDEX}"`);
    return idx;
  }
  try {
    await idx.getStats();
    logger.log(`[muzik-index] index "${MUZIK_INDEX}" sudah wujud`);
  } catch {
    const created = await client.createIndex(MUZIK_INDEX, { primaryKey: 'id' });
    await waitForTask(created.taskUid);
    logger.log(`[muzik-index] index "${MUZIK_INDEX}" dicipta`);
  }
  await idx.updateSettings(muzikSettings());
  return idx;
}

/** Sinchronkan semua chart muzik ke index Meilisearch. */
async function syncMuzik({ logger = console } = {}) {
  const idx = await ensureMuzikIndex({ logger });
  const docs = loadCharts();
  if (!docs.length) {
    logger.warn('[muzik-index] tiada dokumen muzik daripada charts');
    return { indexed: 0, total: 0 };
  }
  // Hapus dulu (idempotent), kemudian tambah baru
  try {
    await idx.deleteAllDocuments();
  } catch { /* baru cipta, tiada apa untuk padam */ }
  const res = await idx.addDocuments(docs);
  await waitForTask(res.taskUid);
  logger.log(`[muzik-index] disinkronkan: ${docs.length} dokumen muzik`);
  return { indexed: docs.length, total: docs.length };
}

/** Cari muzik melalui Meilisearch. */
async function searchMuzikMeili(q, { offset = 0, limit = 20, genre = '', cc = '' } = {}) {
  const idx = client.index(MUZIK_INDEX);
  let filter = [];
  if (genre) filter.push(`genre = "${genre}"`);
  if (cc) filter.push(`cc = "${cc}"`);

  const res = await idx.search(String(q || ''), {
    offset,
    limit,
    filter: filter.length ? filter.join(' AND ') : undefined,
    attributesToHighlight: ['title', 'artist', 'album']
  });

  return {
    hits: res.hits.map((h) => ({
      ...h,
      type: 'music',
      provider: 'meilisearch'
    })),
    total: res.nbHits,
    query: q,
    nextOffset: offset + res.hits.length
  };
}

module.exports = {
  MUZIK_INDEX,
  muzikSettings,
  loadCharts,
  ensureMuzikIndex,
  syncMuzik,
  searchMuzikMeili
};
