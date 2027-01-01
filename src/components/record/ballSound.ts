// The pop of the catcher's mitt and the crack of the bat, synthesized so there
// is no audio file to license. A faster pitch or a harder hit is louder and
// brighter, and rings a little longer.

import { useEffect, useState } from "react"

const STORAGE_KEY = "jbl-sound"

function noiseBuffer(context: BaseAudioContext) {
  const noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.3), context.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  return noise
}

/** A burst of filtered noise that dies away. */
function burst(context: BaseAudioContext, out: AudioNode, noise: AudioBuffer, type: BiquadFilterType,
  frequency: number, q: number, level: number, decay: number) {
  const now = context.currentTime
  const source = context.createBufferSource()
  source.buffer = noise
  const filter = context.createBiquadFilter()
  filter.type = type
  filter.frequency.value = frequency
  filter.Q.value = q
  const gain = context.createGain()
  gain.gain.setValueAtTime(level, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + decay)
  source.connect(filter).connect(gain).connect(out)
  source.start(now)
  source.stop(now + decay)
}

/** A pitched tone that falls and dies away. */
function tone(context: BaseAudioContext, out: AudioNode, from: number, to: number, level: number, decay: number) {
  const now = context.currentTime
  const oscillator = context.createOscillator()
  oscillator.frequency.setValueAtTime(from, now)
  oscillator.frequency.exponentialRampToValueAtTime(to, now + decay)
  const gain = context.createGain()
  gain.gain.setValueAtTime(level, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + decay)
  oscillator.connect(gain).connect(out)
  oscillator.start(now)
  oscillator.stop(now + decay)
}

export function playMitt(context: BaseAudioContext, velo: number) {
  const hard = Math.max(0, Math.min(1, (velo - 72) / 26))
  const out = context.createGain()
  out.gain.value = 0.45 + 0.55 * hard
  out.connect(context.destination)
  const noise = noiseBuffer(context)
  burst(context, out, noise, "highpass", 2800 + 1400 * hard, 0.7, 0.25 + 0.35 * hard, 0.015) // snap
  burst(context, out, noise, "bandpass", 850 + 600 * hard, 1.4, 1.3, 0.05 + 0.04 * hard) // pop
  burst(context, out, noise, "lowpass", 500, 0.7, 0.35, 0.12) // tail
  tone(context, out, 170 + 50 * hard, 70, 0.5, 0.1) // the thud in the pocket
}

/** The bat meeting the ball. `ev` is the exit velocity; a foul is a glancing tick. */
export function playHit(context: BaseAudioContext, ev = 80, foul = false) {
  const hard = Math.max(0, Math.min(1, (ev - 60) / 45))
  const out = context.createGain()
  out.gain.value = (1.1 + 1.2 * hard) * (foul ? 0.6 : 1)
  // Squeezed a little, so the hit lands with weight rather than just a click
  const squeeze = context.createDynamicsCompressor()
  squeeze.threshold.value = -18
  squeeze.ratio.value = 4
  out.connect(squeeze).connect(context.destination)
  const noise = noiseBuffer(context)
  burst(context, out, noise, "highpass", 3000 + 1500 * hard, 0.7, 0.2 + 0.3 * hard, 0.012) // the edge of the crack
  burst(context, out, noise, "bandpass", 1100 + 900 * hard, 0.9, 1.3, (foul ? 0.04 : 0.06) + 0.03 * hard) // crack
  burst(context, out, noise, "bandpass", 520, 0.8, 1.5, (foul ? 0.08 : 0.14) + 0.06 * hard) // the body of the bat
  burst(context, out, noise, "lowpass", 260, 0.7, 1.1 - 0.3 * hard, 0.16) // thud
  tone(context, out, 150 + 40 * hard, 55, 0.9, 0.17) // the weight behind it
  if (!foul) {
    tone(context, out, 720 + 200 * hard, 620, 0.2 * hard, 0.22 + 0.12 * hard) // the wood rings
    tone(context, out, 1650 + 400 * hard, 1500, 0.1 * hard, 0.12)
  }
}

/** The bat cutting the air: noise that sweeps up in pitch and fades. */
export function playSwing(context: BaseAudioContext) {
  const now = context.currentTime
  const source = context.createBufferSource()
  source.buffer = noiseBuffer(context)
  const filter = context.createBiquadFilter()
  filter.type = "bandpass"
  filter.Q.value = 1.6
  filter.frequency.setValueAtTime(500, now)
  filter.frequency.exponentialRampToValueAtTime(2600, now + 0.13)
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.001, now)
  gain.gain.exponentialRampToValueAtTime(0.7, now + 0.06)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16)
  source.connect(filter).connect(gain).connect(context.destination)
  source.start(now)
  source.stop(now + 0.17)
}

/** The ball banging off the outfield fence. */
export function playWall(context: BaseAudioContext) {
  burst(context, context.destination, noiseBuffer(context), "lowpass", 900, 0.8, 0.8, 0.07)
  tone(context, context.destination, 140, 55, 0.6, 0.18)
}

/** A runner sliding: a rough scrape that builds and dies away. */
export function playSlide(context: BaseAudioContext) {
  const now = context.currentTime
  const source = context.createBufferSource()
  source.buffer = noiseBuffer(context)
  const filter = context.createBiquadFilter()
  filter.type = "bandpass"
  filter.frequency.value = 1300
  filter.Q.value = 0.6
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.001, now)
  gain.gain.exponentialRampToValueAtTime(0.55, now + 0.05)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3)
  source.connect(filter).connect(gain).connect(context.destination)
  source.start(now)
  source.stop(now + 0.3)
  tone(context, context.destination, 110, 60, 0.35, 0.12) // the thump of landing
}

/** The crowd: rising noise with a restless ripple. `size` 1 is a home run. */
export function playCheer(context: BaseAudioContext, size = 1) {
  const now = context.currentTime
  const length = 1.6 + 1.6 * size
  const level = 0.18 + 0.3 * size
  const out = context.createGain()
  out.gain.setValueAtTime(0.001, now)
  out.gain.exponentialRampToValueAtTime(level, now + 0.35)
  out.gain.setValueAtTime(level, now + length * 0.45)
  out.gain.exponentialRampToValueAtTime(0.001, now + length)
  out.connect(context.destination)
  const noise = context.createBuffer(1, Math.ceil(context.sampleRate * length), context.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  for (const [frequency, q, share, ripple] of [[650, 0.5, 1, 5.5], [1700, 0.7, 0.7, 7.3], [3200, 0.9, 0.25, 4.1]] as const) {
    const source = context.createBufferSource()
    source.buffer = noise
    const filter = context.createBiquadFilter()
    filter.type = "bandpass"
    filter.frequency.value = frequency
    filter.Q.value = q
    const voice = context.createGain()
    voice.gain.value = share
    // Many voices rising and falling
    const lfo = context.createOscillator()
    lfo.frequency.value = ripple
    const depth = context.createGain()
    depth.gain.value = share * 0.35
    lfo.connect(depth).connect(voice.gain)
    lfo.start(now)
    lfo.stop(now + length)
    source.connect(filter).connect(voice).connect(out)
    source.start(now)
    source.stop(now + length)
  }
}

/**
 * The umpire's calls, spoken recordings served from public/sounds/calls. They are
 * the TTSMaker originals sped up 1.35x with the pitch kept (ffmpeg atempo).
 */
export const CALLS = {
  STRIKE: "strike",
  BALL: "ball",
  STRIKEOUT: "batterout",
  "FOUR BALL": "fourball",
  CHANGE: "change",
  SINGLE: "single",
  "BUNT SINGLE": "single",
  DOUBLE: "double",
  TRIPLE: "triple",
  "HOME RUN": "homerun",
  FOUL: "foul",
  "GROUND OUT": "out",
  "FLY OUT": "out",
  "INFIELD FLY": "out",
  "SAC BUNT": "out",
  "FIELDER'S CHOICE": "out",
  "DOUBLE PLAY": "doubleplay",
  "TRIPLE PLAY": "out",
  "REACH ON ERROR": "error",
  "STOLEN BASE": "stolenbase",
  "PICKOFF": "safe",
  "PITCHING CHANGE": "pitchingchange",
  "PLAY BALL": "playball",
  "GAME SET": "gameset",
} as const

export type Sfx = { kind: "glove" | "swing" | "slide" | "wall" | "cheer" | "call"; level?: number; name?: string }

/** Announces a sound for the viewer's speakers (and the video capture). */
export function sfx(kind: Sfx["kind"], level?: number, name?: string) {
  window.dispatchEvent(new CustomEvent<Sfx>("jbl-sfx", { detail: { kind, level, name } }))
}

export function playSfx(context: BaseAudioContext, { kind, level }: Sfx) {
  if (kind === "glove") playMitt(context, level ?? 80)
  else if (kind === "swing") playSwing(context)
  else if (kind === "slide") playSlide(context)
  else if (kind === "wall") playWall(context)
  else if (kind === "call") return
  else playCheer(context, level ?? 1)
}

// The highlight video renders the same sounds offline and mixes them in
if ((window as { __videoCapture?: boolean }).__videoCapture) {
  const render = async (play: (context: BaseAudioContext) => void, seconds = 0.6) => {
    const context = new OfflineAudioContext(1, Math.ceil(48000 * seconds), 48000)
    play(context)
    const samples = (await context.startRendering()).getChannelData(0)
    const bytes = new Uint8Array(44 + samples.length * 2)
    const view = new DataView(bytes.buffer)
    const text = (at: number, value: string) => [...value].forEach((c, k) => view.setUint8(at + k, c.charCodeAt(0)))
    text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVEfmt ")
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
    view.setUint32(24, 48000, true); view.setUint32(28, 96000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true)
    text(36, "data"); view.setUint32(40, samples.length * 2, true)
    samples.forEach((x, k) => view.setInt16(44 + k * 2, Math.max(-1, Math.min(1, x)) * 32767, true))
    // In chunks: one spread of a few seconds of audio overflows the call stack
    let binary = ""
    for (let k = 0; k < bytes.length; k += 8192) binary += String.fromCharCode(...bytes.subarray(k, k + 8192))
    return btoa(binary)
  }
  const capture = window as unknown as { __renderHit: unknown; __renderMitt: unknown; __renderSfx: unknown }
  capture.__renderHit = (ev: number, foul: boolean) => render((c) => playHit(c, ev, foul))
  capture.__renderMitt = (velo: number) => render((c) => playMitt(c, velo))
  capture.__renderSfx = (kind: "swing" | "slide" | "wall" | "cheer", level: number) =>
    render((c) => playSfx(c, { kind, level }), kind === "cheer" ? 3.4 + 1.6 * (level ?? 1) : 0.6)
}

/**
 * Plays the mitt on every catch and the bat on every contact while sound is on. Sound starts on, but browsers
 * only allow audio after the viewer has touched the page, so it begins at the first touch.
 */
export function useBallSound() {
  const [on, setOn] = useState(() => localStorage.getItem(STORAGE_KEY) !== "off")

  useEffect(() => {
    if (!on) return
    let context: AudioContext | null = null
    const calls = new Map<string, AudioBuffer>()
    const wake = () => {
      if (!context) {
        const created = new AudioContext()
        context = created
        for (const name of new Set(Object.values(CALLS))) {
          fetch(`/sounds/calls/${name}.mp3`)
            .then((response) => response.arrayBuffer())
            .then((data) => created.decodeAudioData(data))
            .then((buffer) => calls.set(name, buffer))
            .catch(() => undefined) // no voice, the other sounds still play
        }
      }
      if (context.state === "suspended") void context.resume()
    }
    const onCatch = (event: Event) => {
      if (context?.state === "running") playMitt(context, (event as CustomEvent<{ velo?: number }>).detail.velo ?? 90)
    }
    // Turned on by a click just now, or remembered and waiting for the first one
    if (navigator.userActivation?.hasBeenActive) wake()
    window.addEventListener("pointerdown", wake)
    window.addEventListener("keydown", wake)
    const onHit = (event: Event) => {
      const { ev, foul } = (event as CustomEvent<{ ev?: number; foul?: boolean }>).detail
      if (context?.state === "running") playHit(context, ev, foul)
    }
    const onSfx = (event: Event) => {
      if (context?.state !== "running") return
      const sound = (event as CustomEvent<Sfx>).detail
      const buffer = sound.kind === "call" && sound.name ? calls.get(sound.name) : undefined
      if (buffer) {
        // A beat after the pop of the mitt
        const source = context.createBufferSource()
        source.buffer = buffer
        const gain = context.createGain()
        gain.gain.value = 0.45
        source.connect(gain).connect(context.destination)
        source.start(context.currentTime + 0.12)
      } else playSfx(context, sound)
    }
    window.addEventListener("jbl-catch", onCatch)
    window.addEventListener("jbl-hit", onHit)
    window.addEventListener("jbl-sfx", onSfx)
    return () => {
      window.removeEventListener("pointerdown", wake)
      window.removeEventListener("keydown", wake)
      window.removeEventListener("jbl-catch", onCatch)
      window.removeEventListener("jbl-hit", onHit)
      window.removeEventListener("jbl-sfx", onSfx)
      void context?.close()
    }
  }, [on])

  const toggle = () => {
    localStorage.setItem(STORAGE_KEY, on ? "off" : "on")
    setOn(!on)
  }
  return [on, toggle] as const
}
