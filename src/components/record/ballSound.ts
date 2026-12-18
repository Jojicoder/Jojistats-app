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

// The highlight video renders the same sounds offline and mixes them in
if ((window as { __videoCapture?: boolean }).__videoCapture) {
  const render = async (play: (context: BaseAudioContext) => void) => {
    const context = new OfflineAudioContext(1, 48000 * 0.6, 48000)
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
    return btoa(String.fromCharCode(...bytes))
  }
  ;(window as unknown as { __renderHit: unknown }).__renderHit = (ev: number, foul: boolean) => render((c) => playHit(c, ev, foul))
}

/**
 * Plays the mitt on every catch and the bat on every contact while sound is on. Sound starts off: browsers
 * only allow audio after the viewer has touched the page.
 */
export function useBallSound() {
  const [on, setOn] = useState(() => localStorage.getItem(STORAGE_KEY) === "on")

  useEffect(() => {
    if (!on) return
    let context: AudioContext | null = null
    const wake = () => {
      context ??= new AudioContext()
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
    window.addEventListener("jbl-catch", onCatch)
    window.addEventListener("jbl-hit", onHit)
    return () => {
      window.removeEventListener("pointerdown", wake)
      window.removeEventListener("keydown", wake)
      window.removeEventListener("jbl-catch", onCatch)
      window.removeEventListener("jbl-hit", onHit)
      void context?.close()
    }
  }, [on])

  const toggle = () => {
    localStorage.setItem(STORAGE_KEY, on ? "off" : "on")
    setOn(!on)
  }
  return [on, toggle] as const
}
