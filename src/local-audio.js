// Local audio playlist manager with IndexedDB persistence and Web Audio bus routing.

const dbName = 'bule.local-audio.v1'
const storeName = 'tracks'
const prefsKey = 'bule.local-audio.prefs.v1'
const audioExt = /\.(mp3|wav|m4a|aac|ogg|oga|flac|opus|webm)$/i

export const loopModes = {
  list: '列表循环',
  single: '单曲循环',
  shuffle: '随机播放'
}

export function cleanTrackName(filename = '') {
  const base = String(filename)
    .replace(/^.*[\\/]/, '')
    .replace(/\.[^.]+$/, '')
    .trim()
  return (base || '未命名音频').slice(0, 80)
}

export function isAudioFile(file) {
  if (!file) return false
  return (typeof file.type === 'string' && file.type.startsWith('audio/')) || audioExt.test(file.name || '')
}

function openDB() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(dbName, 1)
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(storeName))
          req.result.createObjectStore(storeName, { keyPath: 'id' })
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

async function dbAll(db) {
  if (!db) return []
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly')
      const req = tx.objectStore(storeName).getAll()
      req.onsuccess = () => resolve((req.result || []).sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0)))
      req.onerror = () => resolve([])
    } catch {
      resolve([])
    }
  })
}

async function dbPut(db, record) {
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite')
      tx.objectStore(storeName).put(record)
      tx.oncomplete = tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

async function dbDelete(db, id) {
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite')
      tx.objectStore(storeName).delete(id)
      tx.oncomplete = tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

async function dbClear(db) {
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite')
      tx.objectStore(storeName).clear()
      tx.oncomplete = tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export function localAudio(onChange) {
  let tracks = []
  let activeId = null
  let loop = 'list'
  let userPaused = false
  let busActive = false
  let objectUrl = null
  let db = null
  let el = null
  let sourceNode = null
  let loadedId = null
  const listeners = new Set(onChange ? [onChange] : [])

  try {
    const saved = JSON.parse(localStorage.getItem(prefsKey))
    if (saved && Object.hasOwn(loopModes, saved.loop)) loop = saved.loop
    if (typeof saved?.activeId === 'string') activeId = saved.activeId
  } catch {}

  function savePrefs() {
    try {
      localStorage.setItem(prefsKey, JSON.stringify({ loop, activeId }))
    } catch {}
  }

  function emit() {
    for (const fn of listeners) fn()
  }

  function ensureElement() {
    if (el || typeof Audio === 'undefined') return el
    el = new Audio()
    el.preload = 'auto'
    el.crossOrigin = 'anonymous'
    el.addEventListener('ended', () => {
      if (!tracks.length) return
      if (loop === 'single') {
        el.currentTime = 0
        el.play().catch(() => {})
      } else next(true)
    })
    el.addEventListener('play', emit)
    el.addEventListener('pause', emit)
    el.addEventListener('error', () => {
      if (tracks.length > 1 && busActive && !userPaused) next(true)
    })
    return el
  }

  function revokeUrl() {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl)
      objectUrl = null
    }
  }

  function current() {
    return tracks.find((t) => t.id === activeId) || tracks[0] || null
  }

  function loadCurrent() {
    const track = current()
    const audioEl = ensureElement()
    if (!audioEl) return null
    if (!track) {
      audioEl.pause()
      audioEl.removeAttribute('src')
      audioEl.load()
      revokeUrl()
      loadedId = null
      return null
    }
    if (loadedId === track.id && audioEl.src) return track
    revokeUrl()
    activeId = track.id
    loadedId = track.id
    if (track.blob) {
      objectUrl = URL.createObjectURL(track.blob)
      audioEl.src = objectUrl
    } else if (track.url) {
      audioEl.src = track.url
    }
    savePrefs()
    return track
  }

  function connect(ctx, bus) {
    const audioEl = ensureElement()
    if (!audioEl || sourceNode) return
    try {
      sourceNode = ctx.createMediaElementSource(audioEl)
      sourceNode.connect(bus)
    } catch {
      /* Fallback if environment lacks MediaElementAudioSourceNode */
    }
  }

  function sync(shouldPlay) {
    busActive = !!shouldPlay
    const audioEl = ensureElement()
    if (!audioEl) return
    if (busActive && !userPaused && tracks.length) {
      loadCurrent()
      if (audioEl.paused) audioEl.play().catch(() => {})
    } else if (!audioEl.paused) {
      audioEl.pause()
    }
  }

  function play() {
    userPaused = false
    const track = loadCurrent()
    if (track && el && busActive) el.play().catch(() => {})
    emit()
  }

  function pause() {
    userPaused = true
    if (el && !el.paused) el.pause()
    emit()
  }

  function togglePlay() {
    if (userPaused || el?.paused) play()
    else pause()
  }

  function select(id, autoplay = true) {
    if (!tracks.some((t) => t.id === id)) return
    activeId = id
    loadedId = null
    if (autoplay) userPaused = false
    loadCurrent()
    if (autoplay && busActive && el) el.play().catch(() => {})
    savePrefs()
    emit()
  }

  function step(delta, fromEnded = false) {
    if (!tracks.length) return
    const idx = Math.max(
      0,
      tracks.findIndex((t) => t.id === activeId)
    )
    let nextIdx
    if (loop === 'shuffle' && tracks.length > 1) {
      nextIdx = idx
      while (nextIdx === idx) nextIdx = Math.floor(Math.random() * tracks.length)
    } else {
      nextIdx = (idx + delta + tracks.length) % tracks.length
    }
    select(tracks[nextIdx].id, fromEnded || !userPaused)
  }

  const next = (fromEnded = false) => step(1, fromEnded)
  const prev = () => step(-1, false)

  async function addFiles(fileList) {
    const files = Array.from(fileList || []).filter(isAudioFile)
    if (!files.length) return []
    const added = []
    for (const file of files) {
      const record = {
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : String(Date.now() + Math.random()),
        name: cleanTrackName(file.name),
        type: file.type || 'audio/mpeg',
        size: file.size || 0,
        addedAt: Date.now() + added.length,
        blob: file
      }
      tracks.push(record)
      added.push(record)
      await dbPut(db, record)
    }
    if (!activeId || !tracks.some((t) => t.id === activeId)) activeId = added[0].id
    else if (added.length) activeId = added[0].id
    loadedId = null
    userPaused = false
    savePrefs()
    if (busActive) {
      loadCurrent()
      el?.play().catch(() => {})
    }
    emit()
    return added.map(({ id, name, size, addedAt }) => ({ id, name, size, addedAt }))
  }

  function addUrl(url, name) {
    if (typeof url !== 'string' || !url) return null
    const record = {
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : String(Date.now() + Math.random()),
      name: cleanTrackName(name || url),
      url,
      size: 0,
      addedAt: Date.now()
    }
    tracks.push(record)
    activeId = record.id
    loadedId = null
    userPaused = false
    savePrefs()
    if (busActive) {
      loadCurrent()
      el?.play().catch(() => {})
    }
    emit()
    return { id: record.id, name: record.name }
  }

  async function remove(id) {
    const idx = tracks.findIndex((t) => t.id === id)
    if (idx < 0) return
    tracks.splice(idx, 1)
    await dbDelete(db, id)
    if (activeId === id) {
      activeId = tracks[idx]?.id || tracks[0]?.id || null
      loadedId = null
      loadCurrent()
      if (busActive && !userPaused && tracks.length) el?.play().catch(() => {})
    }
    savePrefs()
    emit()
  }

  async function clear() {
    tracks = []
    activeId = null
    loadedId = null
    loadCurrent()
    await dbClear(db)
    savePrefs()
    emit()
  }

  function setLoop(mode) {
    if (!Object.hasOwn(loopModes, mode)) return
    loop = mode
    savePrefs()
    emit()
  }

  function cycleLoop() {
    const keys = Object.keys(loopModes)
    setLoop(keys[(keys.indexOf(loop) + 1) % keys.length])
  }

  const ready = openDB().then(async (database) => {
    db = database
    const saved = await dbAll(db)
    if (saved.length) {
      tracks = [...saved, ...tracks]
      if (!tracks.some((t) => t.id === activeId)) activeId = tracks[0].id
      if (busActive && !userPaused) {
        loadCurrent()
        el?.play().catch(() => {})
      }
      emit()
    }
  })

  return {
    ready,
    connect,
    sync,
    addFiles,
    addUrl,
    remove,
    clear,
    select,
    next,
    prev,
    play,
    pause,
    togglePlay,
    setLoop,
    cycleLoop,
    onChange(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    list() {
      return tracks.map(({ id, name, size, addedAt }) => ({ id, name, size, addedAt }))
    },
    current() {
      const c = current()
      return c ? { id: c.id, name: c.name, size: c.size, addedAt: c.addedAt } : null
    },
    get count() {
      return tracks.length
    },
    get loop() {
      return loop
    },
    get paused() {
      return userPaused || !el || el.paused
    },
    get activeId() {
      return current()?.id || null
    }
  }
}
