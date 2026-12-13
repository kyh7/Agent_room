// A rate is a ceiling. Physics and timers never count frames.
export function frameRate(bule, editing, mode, idleMs, eco, approaching) {
  if (editing || idleMs < 1200 || approaching || bule.path.length || bule.state === 'celebrate')
    return eco ? 30 : 60
  if (bule.state === 'sleep') return eco ? 12 : 15
  if (idleMs >= 60000) return eco ? 15 : 20
  if (mode === 'study' || ['read', 'study', 'focus', 'pause'].includes(bule.state)) return 24
  return 30
}
