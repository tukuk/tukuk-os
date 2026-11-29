'use strict';

const SITE_NAV = [
  { title: 'Read &amp; search', links: [
    { href: '/apps/chat', label: '💬 T Chat Messenger', short: 'T Chat', key: 'tchat', top: true },
    { href: '/', label: 'Home', short: 'Home', key: 'home', top: true },
    { href: '/cari', label: 'Search', short: 'Search', key: 'cari', top: true },
    { href: '/blog', label: 'Blog', short: 'Blog', key: 'blog', top: true },
    { href: '/wiki', label: 'Wiki', short: 'Wiki', key: 'wiki', top: true },
    { href: '/docs', label: 'Documentation', short: 'Docs', key: 'docs', top: true },
    { href: '/about', label: 'About Tukuk-OS', short: 'About', key: 'about', top: true },
    { href: '/index', label: 'Site Index' },
  ] },
  { title: 'World &amp; live', links: [
    { href: '/nasa', label: 'NASA Space', short: 'NASA', key: 'nasa', top: true },
    { href: '/weather', label: 'World Weather', short: 'Weather', key: 'cuaca', top: true },
    { href: '/traffic', label: 'Community Road Reports', short: 'Traffic', key: 'traffic', top: true },
    { href: '/technology', label: 'Live Tech Pulse', short: 'Tech', key: 'teknologi', top: true },
    { href: '/maps', label: 'Maps &amp; Route Planner', short: 'Maps', key: 'peta', top: true },
    { href: '/social', label: 'Chat, Posts &amp; Stories', short: 'Social', key: 'social', top: true },
  ] },
  { title: 'Explore &amp; play', links: [
    { href: '/alat', label: 'Everyday Tools', short: 'Tools', key: 'alat', top: true },
    { href: '/flags', label: 'Flags of the World', short: 'Flags', key: 'bendera', top: true },
    { href: '/learn', label: 'Learn', short: 'Learn', key: 'learn', top: true },
    { href: '/games', label: 'Game Arcade', short: 'Games', key: 'games', top: true },
    { href: '/build', label: 'Tukuk Builder', short: 'Build', key: 'bina', top: true },
    { href: '/apps/chat', label: 'T Chat Messenger' },
    { href: '/flags/quiz', label: 'Guess the Flag Quiz' },
    { href: '/flags/studio', label: 'Flag Studio' },
  ] },
  { title: 'Learn &amp; culture', links: [
    { href: '/study', label: 'General Knowledge' },
    { href: '/academy', label: 'Academy (50 Lessons)' },
    { href: '/recipes', label: 'World Recipes' },
    { href: '/nutrition', label: 'Food &amp; Calories' },
    { href: '/cricket', label: 'Cricket &amp; the World Cup' },
    { href: '/olympics', label: 'Olympics Host Cities' },
    { href: '/money', label: 'World Currency Rates' },
    { href: '/art', label: 'Free Art Gallery' },
    { href: '/life', label: 'Wildlife Atlas' },
    { href: '/health', label: 'Health Basics' },
    { href: '/word', label: 'Word of the Day' },
    { href: '/dictionary', label: 'Dictionary' },
    { href: '/horoscope', label: 'The Zodiac, Honestly' },
    { href: '/thesaurus', label: 'Thesaurus' },
    { href: '/rhymes', label: 'Rhymes' },
    { href: '/idioms', label: 'Idioms' },
    { href: '/air-quality', label: 'Air & Oxygen' },
  ] },
  { title: 'Sky, weather &amp; Earth', links: [
    { href: '/nasa/archive', label: 'APOD Archive' },
    { href: '/nasa/sky', label: 'Sky Tonight' },
    { href: '/nasa/iss', label: 'ISS Live' },
    { href: '/nasa/asteroids', label: 'Asteroid Watch' },
    { href: '/nasa/exoplanets', label: 'Exoplanets' },
    { href: '/weather/map', label: 'Weather Map' },
    { href: '/weather/extremes', label: 'World Extremes' },
    { href: '/weather/clouds', label: 'Cloud Types' },
    { href: '/weather/wind', label: 'Beaufort Wind Scale' },
    { href: '/weather/codes', label: 'Weather Codes' },
    { href: '/earthquakes', label: 'World Earthquakes' },
    { href: '/earthquakes/world', label: 'Major Quakes M4.5+' },
    { href: '/disasters', label: 'Live Disaster Watch' },
    { href: '/countries', label: 'Countries of the World' },
    { href: '/statistics', label: 'World Statistics' },
    { href: '/holidays', label: 'World Public Holidays' },
  ] },
  { title: 'Natural world', links: [
    { href: '/islands', label: 'Islands of the World' },
    { href: '/mountains', label: 'Mountains &amp; Peaks' },
    { href: '/rivers', label: 'Rivers of the World' },
    { href: '/lakes', label: 'Lakes of the World' },
  ] }
];

const SITE_LEGAL = [
  { href: '/about', label: 'About' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
  { href: '/contact', label: 'Contact' },
  { href: '/access', label: 'Accessibility' },
  { href: '/downloads/tukuk-chat.apk', label: 'T Chat APK' }
];

module.exports = { SITE_NAV, SITE_LEGAL };
