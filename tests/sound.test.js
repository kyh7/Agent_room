import test from 'node:test'
import assert from 'node:assert/strict'
import { songs, songOptions, pickSong, barData } from '../src/songs.js'
import { cleanTrackName, isAudioFile, localAudio } from '../src/local-audio.js'
import { mixPrefs, levels, selectPreset, mixer } from '../src/mixer.js'
import { defaults } from '../src/layout.js'

test('内置多首轻音乐结构完整，自动轮播随天气和时段切换', () => {
  const list = Object.values(songs)
  assert.ok(list.length >= 6)
  assert.ok(Object.hasOwn(songOptions, 'auto'))
  for (const song of list) {
    assert.ok(song.sections.length >= 2)
    assert.ok(song.bar > 2 && song.bar < 5)
    for (const sec of song.sections) {
      assert.equal(sec.chords.length, sec.motifs.length)
      for (const chord of sec.chords) assert.ok(chord.every((n) => n >= 30 && n <= 96))
    }
  }
  assert.equal(pickSong('starbox', 'piano', 0, { phase: 'day', weather: 'clear' }), songs.starbox)
  assert.equal(pickSong('auto', 'jazz', 0, { phase: 'night', weather: 'rain' }), songs.rainjazz)
  assert.equal(pickSong('auto', 'lofi', 0, { phase: 'night', weather: 'rain' }), songs.study)
  const snowSong = pickSong('auto', 'piano', 0, { phase: 'night', weather: 'snow' })
  const daySong = pickSong('auto', 'piano', 0, { phase: 'day', weather: 'clear' })
  const rotated = pickSong('auto', 'piano', 16, { phase: 'day', weather: 'clear' })
  assert.equal(snowSong, songs.starbox)
  assert.equal(daySong, songs.morning)
  assert.notEqual(daySong, rotated)
  const b0 = barData(songs.harbour, 0)
  const b4 = barData(songs.harbour, 4)
  assert.notDeepEqual(b0.chord, b4.chord)
})

test('声音混音兼容旧存档，支持指定曲目与本地音乐通道隔离', () => {
  const d = defaults()
  const m = mixPrefs({ preset: 'study', channels: { piano: { on: true, volume: 0.8 } } })
  assert.equal(m.song, 'auto')
  assert.equal(m.channels.local.on, false)
  assert.equal(m.channels.piano.volume, 0.8)
  const ctrl = mixer(d)
  ctrl.selectSong('rainjazz')
  assert.equal(ctrl.mix.song, 'rainjazz')
  assert.equal(ctrl.mix.channels.jazz.on, true)
  assert.equal(ctrl.mix.channels.piano.on, false)
  assert.equal(d.settings.music, true)
  ctrl.activateLocal()
  assert.equal(ctrl.mix.channels.local.on, true)
  assert.equal(ctrl.mix.channels.jazz.on, false)
  const active = levels(d.settings, ctrl.mix, { weather: 'clear', phase: 'night' })
  assert.ok(active.local > 0)
  assert.equal(active.piano, 0)
  selectPreset(ctrl.mix, d.settings, 'study')
  assert.equal(ctrl.mix.song, 'auto')
  assert.equal(ctrl.mix.channels.local.on, false)
})

test('本地音频歌单支持筛选、添加、切换、循环模式与移除', async () => {
  assert.equal(cleanTrackName('/Users/me/Music/01. Midnight Rain.mp3'), '01. Midnight Rain')
  assert.equal(isAudioFile({ name: 'demo.flac', type: '' }), true)
  assert.equal(isAudioFile({ name: 'note.txt', type: 'text/plain' }), false)
  const player = localAudio()
  await player.ready
  const added = await player.addFiles([
    { name: 'alpha.mp3', type: 'audio/mpeg', size: 1024 },
    { name: 'readme.md', type: 'text/markdown', size: 64 },
    { name: 'beta.wav', type: 'audio/wav', size: 2048 }
  ])
  assert.equal(added.length, 2)
  assert.equal(player.count, 2)
  assert.equal(player.current().name, 'alpha')
  player.next()
  assert.equal(player.current().name, 'beta')
  player.prev()
  assert.equal(player.current().name, 'alpha')
  assert.equal(player.loop, 'list')
  player.cycleLoop()
  assert.equal(player.loop, 'single')
  player.cycleLoop()
  assert.equal(player.loop, 'shuffle')
  const urlTrack = player.addUrl('/custom.ogg', '自定义雨声.ogg')
  assert.equal(urlTrack.name, '自定义雨声')
  assert.equal(player.count, 3)
  await player.remove(added[0].id)
  assert.equal(player.count, 2)
  await player.clear()
  assert.equal(player.count, 0)
  assert.equal(player.current(), null)
})
