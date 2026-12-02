// Ironclad Arena: World Fighter — the seven arenas. Each stage is drawn in
// code as layered parallax silhouettes with its own palette and animated
// particles (petals, rain, embers, waves). No images are loaded: every pixel
// of the stage is canvas code, so the game runs fully offline.

export const STAGES = [
  {
    id: 'temple', name: 'Nusantara Temple Dusk', place: 'Indonesia',
    sky: ['#2a1a3a', '#7a2e3d', '#e07b39'], sun: '#ffb347', sunY: 0.3,
    far: '#4a2540', mid: '#2e1830', ground: '#3a2a22', floor: '#54402e', accent: '#ffb347',
    particle: 'lantern', particleColor: '#ffcf6e',
    motto: 'Where silat was born.',
  },
  {
    id: 'dojo', name: 'Kyoto Sakura Dojo', place: 'Japan',
    sky: ['#1c2340', '#4a3a6e', '#b06a8a'], sun: '#f5e6c8', sunY: 0.24,
    far: '#3a2c50', mid: '#241c38', ground: '#2e2118', floor: '#6b4a2f', accent: '#ffb7c9',
    particle: 'petal', particleColor: '#ffc2d4',
    motto: 'Petals fall. Fists rise.',
  },
  {
    id: 'rooftop', name: 'Hong Kong Neon Rooftop', place: 'China',
    sky: ['#0a0a18', '#1a1440', '#3a1a5e'], sun: '#ff4d6d', sunY: 0.28,
    far: '#241a4a', mid: '#160f30', ground: '#14101f', floor: '#2a2438', accent: '#35f0ff',
    particle: 'rain', particleColor: '#7fd4ff',
    motto: 'The city never sleeps.',
  },
  {
    id: 'bridge', name: 'Seoul Night Bridge', place: 'South Korea',
    sky: ['#0c1424', '#1c2f55', '#2f6a8a'], sun: '#e8f4ff', sunY: 0.26,
    far: '#1d3355', mid: '#12203a', ground: '#0f1a28', floor: '#223349', accent: '#6ec6ff',
    particle: 'spark', particleColor: '#a8e0ff',
    motto: 'Lights on the Han River.',
  },
  {
    id: 'beach', name: 'Rio Sunset Beach', place: 'Brazil',
    sky: ['#3a1c4d', '#c94b6d', '#ff9a3d'], sun: '#ffe08a', sunY: 0.34,
    far: '#5e2a55', mid: '#3a1c40', ground: '#2c1a24', floor: '#c99a5b', accent: '#ffdf6b',
    particle: 'ember', particleColor: '#ffd27a',
    motto: 'Sun, sand and samba kicks.',
  },
  {
    id: 'colosseum', name: 'Arena Lucha Colosseum', place: 'Mexico',
    sky: ['#120a1e', '#2e1440', '#5e1a3a'], sun: '#fff3c4', sunY: 0.22,
    far: '#2c1440', mid: '#1c0e2e', ground: '#170d20', floor: '#4a2f45', accent: '#ffd23f',
    particle: 'confetti', particleColor: '#ffd23f',
    motto: 'The crowd roars for blood.',
  },
  {
    id: 'sanctum', name: 'Volcanic Grandmaster Sanctum', place: 'Boss Stage',
    sky: ['#0d0505', '#2e0a0a', '#7a1a08'], sun: '#ff2a1a', sunY: 0.2,
    far: '#33100c', mid: '#1e0808', ground: '#140505', floor: '#2a1210', accent: '#ff3b30',
    particle: 'lava', particleColor: '#ff6a2a',
    motto: 'One throne. One survivor.',
  },
];

export function getStage(id) {
  for (let i = 0; i < STAGES.length; i += 1) {
    if (STAGES[i].id === id) return STAGES[i];
  }
  return STAGES[0];
}
