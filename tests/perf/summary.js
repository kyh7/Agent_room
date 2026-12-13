import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const rows = readFileSync(process.argv[2], 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map((line) => line.split(',').map(Number))
assert(rows.length >= 4 && rows.length % 2 === 0)
const samples = []
for (let i = 0; i < rows.length; i += 2) {
  const a = rows[i],
    b = rows[i + 1]
  assert(a[0] === b[0] && a[1] === rows[0][1] && b[1] === rows[1][1])
  const [cpu, bytes, interrupts, idle, energy, logical, reads, writes] = a
    .slice(2)
    .map((x, k) => x + b[k + 2])
  samples.push({ time: a[0], cpu, MiB: bytes / 1048576, interrupts, idle, energy, logical, reads, writes })
}
const first = samples[0],
  last = samples.at(-1)
const delta = (key) => last[key] - first[key]
const elapsed = delta('time')
const rate = (a, b) => (100 * (b.cpu - a.cpu)) / (b.time - a.time)
const mem = samples.map((r) => r.MiB)
const result = {
  seconds: elapsed,
  cpuPercent: rate(first, last),
  peakCpuPercent: Math.max(...samples.slice(1).map((b, i) => rate(samples[i], b))),
  meanMiB: mem.reduce((a, b) => a + b, 0) / mem.length,
  peakMiB: Math.max(...mem),
  startMiB: first.MiB,
  endMiB: last.MiB,
  interruptsPerSec: delta('interrupts') / elapsed,
  packageIdlePerSec: delta('idle') / elapsed,
  joules: delta('energy') / 1e9,
  meanMilliwatts: delta('energy') / 1e6 / elapsed,
  logicalKiB: delta('logical') / 1024,
  readKiB: delta('reads') / 1024,
  writtenKiB: delta('writes') / 1024
}
console.table(Object.fromEntries(Object.entries(result).map(([k, n]) => [k, n.toFixed(3)])))
