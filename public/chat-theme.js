(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TChatTheme = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const COLORS = {
    background: '--bg',
    panel: '--panel',
    line: '--line',
    text: '--text',
    muted: '--muted',
    accent: '--accent',
    accentFill: '--accent-fill',
    chatBackground: '--chat-wall-1',
    chatBackgroundAlt: '--chat-wall-2'
  };
  const REQUIRED = Object.keys(COLORS);
  const ROOT_KEYS = ['version', 'name', 'colors'];

  function normalize(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Theme must be a JSON object.');
    if (Object.keys(data).some(key => !ROOT_KEYS.includes(key))) throw new Error('Theme contains an unsupported property.');
    if (data.version !== 1) throw new Error('Unsupported theme version; expected version 1.');
    if (typeof data.name !== 'string' || !data.name.trim() || data.name.length > 40) throw new Error('Theme name must be 1–40 characters.');
    if (!data.colors || typeof data.colors !== 'object' || Array.isArray(data.colors)) throw new Error('Theme colors are missing.');
    if (Object.keys(data.colors).some(key => !REQUIRED.includes(key))) throw new Error('Theme contains an unsupported color.');

    const colors = {};
    for (const key of REQUIRED) {
      const value = data.colors[key];
      if (typeof value !== 'string' || !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) {
        throw new Error('Invalid color for ' + key + '; use a hex color such as #345678.');
      }
      colors[key] = value.length === 4
        ? '#' + value.slice(1).split('').map(char => char + char).join('').toLowerCase()
        : value.toLowerCase();
    }
    return { version: 1, name: data.name.trim(), colors };
  }

  function parse(input) {
    if (typeof input !== 'string') throw new Error('Theme file must be JSON text.');
    if (input.length > 32768) throw new Error('Theme file is too large (maximum 32 KB).');
    let data;
    try { data = JSON.parse(input); }
    catch { throw new Error('Theme file must contain valid JSON.'); }
    return normalize(data);
  }

  function apply(theme, element) {
    const root = element || (typeof document !== 'undefined' && document.documentElement);
    if (!root || !root.style) return;
    const safeTheme = normalize(theme);
    clear(root);
    for (const key of REQUIRED) root.style.setProperty(COLORS[key], safeTheme.colors[key]);
    root.style.setProperty('--chat-bubble-text', safeTheme.colors.text);
  }

  function clear(element) {
    const root = element || (typeof document !== 'undefined' && document.documentElement);
    if (!root || !root.style) return;
    for (const property of [...Object.values(COLORS), '--chat-bubble-text']) root.style.removeProperty(property);
  }

  return { parse, normalize, apply, clear };
});