// Multi-section original light-music compositions for BULE's Little Room.
// Each song defines A/B/C harmonic sections, melodic motifs, scale notes, and instrument style.

export const songs = {
  harbour: {
    name: '维港月色 · 柔和钢琴',
    bus: 'piano',
    style: 'piano',
    bar: 3.24,
    restChance: 0.28,
    scale: [60, 62, 64, 67, 69, 72, 74, 76, 79, 81],
    sections: [
      {
        chords: [
          [48, 55, 64, 71],
          [45, 52, 60, 67],
          [41, 48, 57, 64],
          [43, 50, 59, 67]
        ],
        motifs: [
          [76, 79, 83],
          [79, 76, 72],
          [74, 76, 72],
          [74, 71]
        ]
      },
      {
        chords: [
          [41, 48, 57, 64],
          [40, 47, 55, 64],
          [38, 45, 53, 60],
          [43, 50, 57, 62]
        ],
        motifs: [
          [72, 76, 81],
          [79, 76, 74],
          [72, 69, 72],
          [74, 76, 74]
        ]
      },
      {
        chords: [
          [45, 52, 59, 64],
          [41, 48, 55, 60],
          [48, 55, 62, 64],
          [43, 50, 59, 62]
        ],
        motifs: [
          [76, 74, 72],
          [72, 74, 76],
          [79, 76],
          [74, 71]
        ]
      }
    ]
  },
  morning: {
    name: '晴窗微风 · 原声拨弦',
    bus: 'piano',
    style: 'pluck',
    bar: 2.86,
    restChance: 0.25,
    scale: [67, 69, 71, 74, 76, 79, 81, 83, 86],
    sections: [
      {
        chords: [
          [43, 50, 59, 66],
          [40, 47, 55, 62],
          [48, 55, 64, 71],
          [50, 57, 66, 69]
        ],
        motifs: [
          [74, 78, 79, 83],
          [79, 76, 74],
          [76, 79, 81],
          [78, 74]
        ]
      },
      {
        chords: [
          [48, 55, 62, 67],
          [47, 54, 62, 66],
          [45, 52, 60, 67],
          [50, 57, 64, 69]
        ],
        motifs: [
          [79, 78, 74],
          [78, 76, 71],
          [72, 74, 79],
          [78, 76, 74]
        ]
      },
      {
        chords: [
          [40, 47, 54, 59],
          [48, 55, 64, 67],
          [43, 50, 57, 59],
          [50, 57, 62, 66]
        ],
        motifs: [
          [71, 74, 76],
          [79, 76, 74],
          [74, 71],
          [74, 78]
        ]
      }
    ]
  },
  rainjazz: {
    name: '雨夜爵士吧 · 轻爵士',
    bus: 'jazz',
    style: 'jazz',
    bar: 3.04,
    restChance: 0.3,
    scale: [65, 67, 69, 72, 74, 77, 79, 81],
    sections: [
      {
        chords: [
          [53, 57, 60, 64, 67],
          [50, 53, 57, 60, 64],
          [46, 53, 57, 60, 62],
          [48, 52, 58, 62, 65]
        ],
        motifs: [
          [76, 74, 72],
          [74, 72, 69],
          [72, 74, 77],
          [74, 70, 69]
        ]
      },
      {
        chords: [
          [55, 58, 62, 65, 69],
          [48, 52, 58, 62, 67],
          [53, 57, 60, 64, 69],
          [45, 52, 55, 60, 64]
        ],
        motifs: [
          [77, 74, 72],
          [76, 72, 70],
          [72, 76, 79],
          [76, 72]
        ]
      },
      {
        chords: [
          [50, 53, 57, 60, 64],
          [55, 58, 62, 65, 69],
          [48, 52, 58, 62, 64],
          [53, 57, 60, 64, 67]
        ],
        motifs: [
          [74, 77, 76],
          [74, 72],
          [74, 70, 72],
          [72, 69]
        ]
      }
    ]
  },
  study: {
    name: '深夜书房 · 暖感 Lo-fi',
    bus: 'lofi',
    style: 'lofi',
    bar: 3.12,
    restChance: 0.34,
    scale: [63, 65, 67, 70, 72, 75, 77, 79],
    sections: [
      {
        chords: [
          [48, 55, 58, 62, 63],
          [41, 48, 51, 55, 56],
          [46, 53, 56, 60, 62],
          [51, 55, 58, 62, 65]
        ],
        motifs: [
          [75, 74, 70],
          [72, 70, 67],
          [70, 72, 74],
          [75, 70]
        ]
      },
      {
        chords: [
          [44, 51, 55, 58, 60],
          [43, 50, 53, 58, 62],
          [48, 55, 58, 62, 67],
          [46, 53, 56, 60, 62]
        ],
        motifs: [
          [72, 75, 74],
          [70, 67, 70],
          [74, 75, 72],
          [70, 68, 67]
        ]
      },
      {
        chords: [
          [41, 48, 51, 55, 60],
          [46, 53, 56, 60, 65],
          [51, 55, 58, 62, 67],
          [48, 55, 58, 62, 63]
        ],
        motifs: [
          [75, 72, 70],
          [72, 74],
          [75, 77, 75],
          [70, 67]
        ]
      }
    ]
  },
  starbox: {
    name: '星河八音盒 · 钟琴',
    bus: 'piano',
    style: 'celesta',
    bar: 3.36,
    restChance: 0.38,
    scale: [74, 76, 78, 81, 83, 86, 88, 90],
    sections: [
      {
        chords: [
          [50, 57, 66, 73],
          [47, 54, 62, 69],
          [43, 50, 59, 66],
          [45, 52, 61, 69]
        ],
        motifs: [
          [81, 86, 85],
          [81, 78, 76],
          [78, 81, 83],
          [81, 76]
        ]
      },
      {
        chords: [
          [43, 50, 59, 66],
          [42, 49, 57, 64],
          [47, 54, 62, 69],
          [45, 52, 59, 64]
        ],
        motifs: [
          [83, 81, 78],
          [81, 76, 74],
          [78, 81, 86],
          [85, 81]
        ]
      }
    ]
  },
  seabreeze: {
    name: '海风极简 · 温暖氛围',
    bus: 'piano',
    style: 'ambient',
    bar: 3.68,
    restChance: 0.45,
    scale: [65, 67, 69, 71, 72, 74, 76, 79],
    sections: [
      {
        chords: [
          [41, 48, 57, 64],
          [43, 50, 59, 64],
          [45, 52, 60, 67],
          [48, 55, 62, 67]
        ],
        motifs: [
          [76, 79],
          [74, 71],
          [76, 72],
          [74, 79]
        ]
      },
      {
        chords: [
          [41, 48, 55, 60],
          [40, 47, 55, 62],
          [38, 45, 53, 60],
          [43, 50, 57, 62]
        ],
        motifs: [
          [72, 76],
          [74, 79],
          [72, 69],
          [74, 72]
        ]
      }
    ]
  }
}

export const songOptions = {
  auto: '随心轮播（自动选曲）',
  ...Object.fromEntries(Object.entries(songs).map(([id, s]) => [id, s.name]))
}

export function pickSong(choice, bus, barIndex, sky) {
  if (choice && choice !== 'auto' && Object.hasOwn(songs, choice)) return songs[choice]
  if (bus === 'jazz') return songs.rainjazz
  if (bus === 'lofi') return songs.study
  // Rotate smoothly every 16 bars (~50s), gently weighted by time and weather.
  const cycle = Math.floor(barIndex / 16)
  const order =
    sky?.weather === 'snow'
      ? ['starbox', 'harbour', 'seabreeze', 'morning']
      : sky?.phase === 'dawn' || sky?.phase === 'day'
        ? ['morning', 'harbour', 'seabreeze', 'starbox']
        : ['harbour', 'seabreeze', 'starbox', 'morning']
  return songs[order[cycle % order.length]]
}

export function barData(song, barIndex) {
  const section = song.sections[Math.floor(barIndex / 4) % song.sections.length]
  const step = barIndex % section.chords.length
  const chord = section.chords[step]
  const motif = section.motifs[step]
  // Keep bar 0 immediately expressive; allow gentle breathing rests on later bars.
  const turn = Math.floor(barIndex / (song.sections.length * 4))
  return { chord, motif, step, turn, sectionIndex: Math.floor(barIndex / 4) % song.sections.length }
}
