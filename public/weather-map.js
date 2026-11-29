'use strict';

(function () {
  const configEl = document.getElementById('wxmap-config');
  const mapEl = document.getElementById('wxmap');
  if (!configEl || !mapEl) return;

  let weatherLayers;
  try { weatherLayers = JSON.parse(configEl.textContent || '[]'); }
  catch { weatherLayers = []; }

  const statusEl = document.getElementById('wxmap-status');
  const detailEl = document.getElementById('wxmap-detail');
  const cloudflareEl = document.getElementById('wxmap-cloudflare');
  const exportButton = document.getElementById('wxmap-export4k');
  const control = (id) => document.getElementById(id);
  const setStatus = (text) => {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.hidden = !text;
  };
  const number = (value, unit) => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
    ? `${Number(value)}${unit || ''}` : '—';

  const layerIds = new Map([
    ['precipitation_new', 'wx-rain-layer'],
    ['clouds_new', 'wx-clouds-layer'],
    ['pressure_new', 'wx-pressure-layer'],
  ]);
  const layerControls = new Map([
    ['precipitation_new', 'wxmap-rain'],
    ['clouds_new', 'wxmap-clouds'],
    ['pressure_new', 'wxmap-pressure'],
  ]);

  function reportPoint(lat, lon) {
    if (!detailEl) return;
    detailEl.textContent = `Loading weather and sea conditions for ${lat.toFixed(3)}, ${lon.toFixed(3)}…`;
    fetch(`/api/peta/storm?lat=${encodeURIComponent(lat.toFixed(3))}&lon=${encodeURIComponent(lon.toFixed(3))}`, {
      headers: { Accept: 'application/json' },
    }).then((response) => response.json()).then((data) => {
      if (!data.ok) throw new Error('point data unavailable');
      const point = data.point || {};
      const marine = data.marine || {};
      const lines = [`${lat.toFixed(3)}, ${lon.toFixed(3)}`];
      if (data.pointError) lines.push('Weather forecast unavailable at this point.');
      else lines.push(`Weather: ${point.wx || '—'} · temperature ${number(point.tempC, ' °C')}`);
      lines.push(`Wind: ${number(point.windKmh, ' km/h')}${point.windDir == null ? '' : ` · from ${point.windDir}°`}`);
      lines.push(marine.ok
        ? `Offshore waves: ${number(marine.waveHeightM, ' m')} · period ${number(marine.wavePeriodS, ' s')}${marine.waveDir == null ? '' : ` · direction ${marine.waveDir}°`}`
        : `Marine model: ${marine.error || 'no sea-state value at this location'}`);
      lines.push('Weather and marine model: Open-Meteo · click another point to update.');
      detailEl.textContent = lines.join('\n');
    }).catch(() => {
      detailEl.textContent = 'Could not load this point. Try another location in a moment.';
    });
  }

  function loadCloudflareSummary() {
    if (!cloudflareEl) return;
    fetch('/api/weather/cloudflare-radar', { headers: { Accept: 'application/json' } })
      .then((response) => response.json())
      .then((data) => {
        if (!data.ok) {
          cloudflareEl.textContent = data.reason === 'license_not_confirmed'
            ? 'Disabled: confirm that the CC BY-NC 4.0 licence is suitable for this deployment.'
            : data.reason === 'token_required'
              ? 'Disabled: configure CLOUDFLARE_RADAR_API_TOKEN with Radar:Read permission.'
              : 'Cloudflare Radar is temporarily unavailable.';
          return;
        }
        const values = data.distribution || {};
        cloudflareEl.textContent = `Global HTTP device mix · last 24 hours\nDesktop ${number(values.desktop, '%')} · mobile ${number(values.mobile, '%')} · other ${number(values.other, '%')}${data.updatedAt ? `\nUpdated ${data.updatedAt}` : ''}\nCloudflare Radar · CC BY-NC 4.0 · Internet traffic, not weather.`;
      }).catch(() => {
        cloudflareEl.textContent = 'Cloudflare Radar summary is unavailable right now.';
      });
  }

  function mapStyle() {
    const sources = {
      'wx-street': {
        type: 'raster', tileSize: 256, tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
      },
      'wx-satellite': {
        type: 'raster', tileSize: 256,
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        attribution: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
      },
      'wx-traffic': {
        type: 'raster', tileSize: 256, tiles: [`${location.origin}/api/traffic/tiles/{z}/{x}/{y}`],
        attribution: 'Traffic © Google',
      },
    };
    const styleLayers = [
      { id: 'wx-street-layer', type: 'raster', source: 'wx-street', layout: { visibility: 'visible' } },
      { id: 'wx-satellite-layer', type: 'raster', source: 'wx-satellite', layout: { visibility: 'none' } },
    ];
    weatherLayers.forEach((layer) => {
      const id = layerIds.get(layer.layer);
      if (!id) return;
      sources[`wx-${layer.layer}`] = {
        type: 'raster', tileSize: 256, tiles: [layer.url], attribution: 'Weather tiles © OpenWeather',
      };
      styleLayers.push({
        id, type: 'raster', source: `wx-${layer.layer}`,
        paint: { 'raster-opacity': 0.8 },
        layout: { visibility: layer.def ? 'visible' : 'none' },
      });
    });
    styleLayers.push({
      id: 'wx-traffic-layer', type: 'raster', source: 'wx-traffic',
      layout: { visibility: 'none' },
    });
    return { version: 8, sources, layers: styleLayers };
  }

  function setupControls(map, isMapLibre, fallbackLayers) {
    const setLayer = (id, visible) => {
      if (isMapLibre) {
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
      } else {
        const layer = fallbackLayers[id];
        if (!layer) return;
        if (visible && !map.hasLayer(layer)) layer.addTo(map);
        else if (!visible && map.hasLayer(layer)) map.removeLayer(layer);
      }
    };

    for (const [layer, id] of layerIds) {
      const input = control(layerControls.get(layer));
      if (!input) continue;
      input.checked = !!weatherLayers.find((item) => item.layer === layer && item.def);
      input.addEventListener('change', () => setLayer(id, input.checked));
    }
    const trafficInput = control('wxmap-traffic');
    if (trafficInput) trafficInput.addEventListener('change', () => setLayer('wx-traffic-layer', trafficInput.checked));

    const basemap = control('wxmap-basemap');
    if (basemap) basemap.addEventListener('change', () => {
      const satellite = basemap.value === 'satellite';
      setLayer('wx-street-layer', !satellite);
      setLayer('wx-satellite-layer', satellite);
    });

    const globeButton = control('wxmap-globe');
    const flatButton = control('wxmap-flat');
    if (isMapLibre) {
      const setProjection = (projection) => {
        map.setProjection({ type: projection });
        map.easeTo({ pitch: 0, duration: 350 });
        if (globeButton) globeButton.setAttribute('aria-pressed', String(projection === 'globe'));
        if (flatButton) flatButton.setAttribute('aria-pressed', String(projection === 'mercator'));
      };
      if (globeButton) globeButton.addEventListener('click', () => setProjection('globe'));
      if (flatButton) flatButton.addEventListener('click', () => setProjection('mercator'));
    } else {
      if (globeButton) globeButton.disabled = true;
      if (flatButton) flatButton.disabled = true;
      if (exportButton) exportButton.disabled = true;
    }
  }

  function bootLeaflet() {
    if (!window.L) {
      setStatus('The interactive map libraries could not be loaded. Reload the page or check your connection.');
      return;
    }
    try {
      const map = window.L.map(mapEl, { worldCopyJump: true, minZoom: 2, maxZoom: 12 }).setView([3.8, 107], 4);
      const street = window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
      }).addTo(map);
      const satellite = window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 18, attribution: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
      });
      const fallbackLayers = {
        'wx-street-layer': street,
        'wx-satellite-layer': satellite,
        'wx-traffic-layer': window.L.tileLayer('/api/traffic/tiles/{z}/{x}/{y}', { maxZoom: 12, attribution: 'Traffic © Google' }),
      };
      weatherLayers.forEach((layer) => {
        const id = layerIds.get(layer.layer);
        if (!id) return;
        fallbackLayers[id] = window.L.tileLayer(layer.url, { maxZoom: 12, opacity: 0.8, attribution: 'Weather tiles © OpenWeather' });
        if (layer.def) fallbackLayers[id].addTo(map);
      });
      setupControls(map, false, fallbackLayers);
      map.on('click', (event) => reportPoint(event.latlng.lat, event.latlng.lng));
      setStatus('3D globe unavailable; showing the 2D map instead.');
      if (window.ResizeObserver) new ResizeObserver(() => map.invalidateSize()).observe(mapEl);
    } catch {
      setStatus('The weather map could not be started. Please reload this page.');
    }
  }

  async function export4k(map) {
    if (!window.maplibregl || !map || !exportButton) return;
    exportButton.disabled = true;
    setStatus('Preparing 3840×2160 PNG…');
    try {
      const output = document.createElement('canvas');
      output.width = 3840;
      output.height = 2160;
      const context = output.getContext('2d');
      if (!context) throw new Error('Could not create the export canvas.');
      context.drawImage(map.getCanvas(), 0, 0, output.width, output.height);
      context.fillStyle = 'rgba(255,255,255,.92)';
      context.fillRect(0, 2118, 3840, 42);
      context.fillStyle = '#111';
      context.font = '20px sans-serif';
      context.fillText('© OpenStreetMap contributors · Imagery © Esri, Maxar, Earthstar Geographics, GIS User Community · Weather © OpenWeather', 24, 2146);
      const blob = await new Promise((resolve) => output.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('The browser could not encode this image.');
      const link = document.createElement('a');
      const objectUrl = URL.createObjectURL(blob);
      link.href = objectUrl;
      link.download = `tukuk-weather-map-${new Date().toISOString().slice(0, 10)}-4k.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
      setStatus('4K PNG exported at 3840×2160. It is enlarged from the visible map; no extra detail is invented.');
    } catch (error) {
      setStatus(error && error.message ? error.message : '4K export failed on this device.');
    } finally {
      exportButton.disabled = false;
    }
  }

  function bootMapLibre() {
    if (!window.maplibregl) return bootLeaflet();
    let map;
    try {
      map = new window.maplibregl.Map({
        container: mapEl,
        style: mapStyle(),
        center: [107, 3.8],
        zoom: 2.6,
        minZoom: 1.5,
        maxZoom: 12,
        projection: { type: 'globe' },
        attributionControl: true,
        preserveDrawingBuffer: true,
      });
      map.addControl(new window.maplibregl.NavigationControl(), 'top-right');
      map.addControl(new window.maplibregl.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');
      setupControls(map, true, null);
      map.on('click', (event) => reportPoint(event.lngLat.lat, event.lngLat.lng));
      map.on('load', () => setStatus('Click anywhere for weather and offshore wave conditions.'));
      map.on('error', () => {
        if (!map.loaded()) setStatus('Map tiles are still loading; a provider may be temporarily unavailable.');
      });
      if (exportButton) exportButton.addEventListener('click', () => export4k(map));
      if (window.ResizeObserver) new ResizeObserver(() => map.resize()).observe(mapEl);
    } catch {
      if (map) map.remove();
      mapEl.replaceChildren();
      bootLeaflet();
    }
  }

  function boot() {
    loadCloudflareSummary();
    bootMapLibre();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();