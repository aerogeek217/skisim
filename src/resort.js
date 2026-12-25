// The mountains you can ski, and which one you're on today. Lower hills are lifted by `up` metres inside the game,
// so the thin air, haze and clouds that were set up for Breckenridge sit right on them too.
export const RESORTS = {
  breckenridge: {
    id: 'breckenridge', name: 'Breckenridge', state: 'Colorado', tz: -7, up: 0, tag: 'Good any day, all season', sum: 'Five big peaks, open bowls and bumps above the trees', tint: '#7d2a1c', sky: ['#3f6d94', '#f0b98a'],
    places: [['Peak 8 base', 34, -34], ['Peak 7 base', 30, -505], ['Peak 9 base', 1660, 640], ['Peak 10 base', 800, 2030], ['Town (Snowflake lift)', 1262, 262]], bases: 4,
    open: [-2838, 782, 1.05], face: -1.57, first: 'Colorado', wood: /Colorado|Kensho|Falcon|Rocky|Gondola/,
    paint: { 'Imperial SuperChair': '#27405c', 'Colorado SuperChair': '#8c2f22', 'Falcon SuperChair': '#7b2d23', 'QuickSilver SuperChair': '#5d6b76', 'Independence SuperChair': '#2c4a63', 'Kensho SuperChair': '#39505f', 'BreckConnect Gondola': '#4b5963' },
    // the trail map: which way is up, the piece of ground it shows (metres to the right, then metres up), and how big a kilometre is drawn
    map: { up: [-1, 0], r: [-3710, 2370], t: [-2660, 4170], k: 1, low: 2880, tall: 1.25, line: 'Peaks 6, 7, 8, 9 and 10   ·   Highest lift 12,840 feet' },
    town: [1290, 300], owner: 'Breckenridge Ski Resort',
    talk: ['Did you see the goats up on the ridge?', 'First time at Breck? You picked a good day.', 'You can see the lake from the top of Imperial.'],
  },
  'granite-peak': {
    id: 'granite-peak', name: 'Granite Peak', state: 'Wisconsin', tz: -6, up: 2560, tag: 'Rib Mountain, Wausau', sum: 'Bare maples, quick laps and long views over farm country', tint: '#24476b', sky: ['#2f5a86', '#f2c39a'],
    places: [['Main base', 300, -196], ['Cupid lift', 778, 250], ['Dasher lift', -474, -306]], bases: 3,
    open: [-728, 612, -.47], first: 'Comet', wood: /Comet|Cupid/,
    paint: { Comet: '#27405c', Blitzen: '#7b2d23', Santa: '#8c2f22', Cupid: '#2c4a63', Dasher: '#39505f' },
    face: 3.14, map: { up: [0, 1], r: [-1120, 1130], t: [-560, 1030], k: 2.55, low: 2900, tall: 1.35, line: 'Rib Mountain   ·   Wausau, Wisconsin' },
    town: null, owner: 'Granite Peak Ski Area',
    talk: ['Watch out for the Hodag in the woods!', 'First time at Granite Peak? You picked a good day.', 'You can see all of Wausau from the top.'],
  },
  'jackson-hole': {
    id: 'jackson-hole', name: 'Jackson Hole', state: 'Wyoming', tz: -7, up: 600, tag: 'Teton Village', sum: 'Big, steep and wild, with a red tram to the top', tint: '#8a2f1f', sky: ['#35658f', '#f4b58c'],
    places: [['Teton Village', 1862, 860], ['Eagle’s Rest', 1722, 640], ['Moose Creek', 1100, 1480]], bases: 3,
    open: [-1490, -185, 1.05], face: -1.57, first: 'Aerial Tram', wood: /Bridger|Sweetwater|Teewinot|Casper/, tram: [.40, .028, .022],
    paint: { 'Bridger Gondola': '#4b5963', Thunder: '#27405c', Sublette: '#8c2f22', 'Apres Vous': '#7b2d23', Teewinot: '#39505f', Casper: '#5d6b76', Teton: '#2c4a63' },
    map: { up: [-1, 0], r: [-2380, 2560], t: [-2330, 3330], k: 1.14, low: 2500, tall: .95, line: 'Rendezvous Mountain and Apres Vous   ·   4,139 feet from top to bottom' },
    town: [1900, 900], owner: 'Jackson Hole Mountain Resort',
    talk: ['Are you going to jump into Corbet’s?', 'First time at Jackson Hole? You picked a good day.', 'Take the tram up. You can see the Grand Teton from there.'],
  },
  zermatt: {
    id: 'zermatt', name: 'Zermatt', state: 'Switzerland', tz: 1, up: 1300, tag: 'Under the Matterhorn', sum: 'Long red runs, glaciers and the most famous peak in the Alps', tint: '#27506b', sky: ['#2f6596', '#f6c7a4'], euro: 1,
    places: [['Zermatt village', -440, -3920], ['Findeln', 1610, -3440], ['Furi', -1250, -2490], ['Riffelberg', 440, -1530], ['Trockener Steg', -1990, 860]], bases: 3,
    open: [-2060, 800, -2.0, 1.8, -1.1], face: 3.14, first: 'Matterhorn Express', wood: /Findeln|Matterhorn Express|Riffelberg|Blauherd/, tram: [.55, .56, .57],
    paint: { 'Matterhorn Express': '#7b2d23', 'Riffelberg Express': '#27405c', Gifthittli: '#39505f', Hirli: '#2c4a63', Furggsattel: '#5d6b76', Patrullarve: '#8c2f22', Kumme: '#4b5963' },
    map: { up: [0, 1], r: [-5150, 7500], t: [-6750, 5550], k: .47, low: 2850, tall: .8, line: 'Rothorn, Gornergrat, Schwarzsee and the Klein Matterhorn' },
    town: [-300, -4700], owner: 'the lift company',
    talk: ['Have you seen the Matterhorn yet? You can’t miss it.', 'Grüezi! First time in Zermatt? You picked a good day.', 'You can ski all the way from the glacier to the village.'],
  },
};
const KEY = 'skisim-resort', known = k => Object.prototype.hasOwnProperty.call(RESORTS, k);
export const picked = () => { // named in the address, or just chosen from the menu. Otherwise you get asked
  if (globalThis.RESORT) return globalThis.RESORT; try { const h = location.hash.slice(1); if (known(h)) return h; const s = sessionStorage.getItem(KEY); if (known(s)) return s; } catch { } return null;
};
export const last = () => { try { const s = localStorage.getItem(KEY); return known(s) ? s : null; } catch { return null; } };
export const R = { ...RESORTS.breckenridge };
export const use = k => { for (const q of Object.keys(R)) delete R[q]; Object.assign(R, RESORTS[known(k) ? k : 'breckenridge']); };
export const choose = k => { try { localStorage.setItem(KEY, k); sessionStorage.removeItem(KEY); } catch { } use(k); };
// changing mountains starts the page again with the other one
export const travel = k => { try { localStorage.setItem(KEY, k); sessionStorage.setItem(KEY, k); if (location.hash) location.hash = k; } catch { location.hash = k; } location.reload(); };
use(picked());
export const hourOf = d => (d.getUTCHours() + 24 + R.tz) % 24, minuteOf = d => (d.getUTCHours() * 60 + d.getUTCMinutes() + 1440 + R.tz * 60) % 1440, local = d => new Date(+d + R.tz * 36e5);
