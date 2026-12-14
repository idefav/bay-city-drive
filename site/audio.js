// Procedural GTA-style UI SFX & Synthwave / Midnight Lo-Fi Radio via Web Audio API
// Zero external audio dependencies; unlocks safely on first user gesture.

const RADIO_MODES = ['off', 'synth', 'midnight']

export class GtaAudioEngine {
  constructor() {
    this.ctx = null
    this.master = null
    this.radioGain = null
    this.sfxMuted = false
    this.radioMode = 'off'
    this.timerId = null
    this.step = 0
  }

  setMuted(muted) {
    this.sfxMuted = Boolean(muted)
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.sfxMuted ? 0 : 0.28, this.ctx.currentTime, 0.02)
    }
    if (this.sfxMuted && this.radioMode !== 'off') {
      this.setRadio('off')
    }
    return this.sfxMuted
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {})
      }
      return this.ctx
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    try {
      this.ctx = new AudioCtx()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0.28
      this.master.connect(this.ctx.destination)

      this.radioGain = this.ctx.createGain()
      this.radioGain.gain.value = 0.22
      this.radioGain.connect(this.master)
      return this.ctx
    } catch {
      return null
    }
  }

  playTone({ freq = 440, endFreq = null, duration = 0.08, type = 'triangle', gain = 0.22, delay = 0 } = {}) {
    if (this.sfxMuted) return
    const ctx = this.ensureContext()
    if (!ctx || !this.master) return

    const now = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now)
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration)
    }
    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(gain, now + 0.008)
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration)

    osc.connect(env)
    env.connect(this.master)
    osc.start(now)
    osc.stop(now + duration + 0.02)
  }

  playTab() {
    this.playTone({ freq: 520, endFreq: 390, duration: 0.055, type: 'triangle', gain: 0.22 })
  }

  playConfirm() {
    this.playTone({ freq: 587.33, duration: 0.075, type: 'sine', gain: 0.24, delay: 0 })
    this.playTone({ freq: 880, duration: 0.13, type: 'triangle', gain: 0.24, delay: 0.055 })
  }

  playBlip() {
    this.playTone({ freq: 740, endFreq: 988, duration: 0.09, type: 'sine', gain: 0.18 })
  }

  playKey() {
    this.playTone({ freq: 640, endFreq: 480, duration: 0.038, type: 'square', gain: 0.09 })
  }

  playWantedUp() {
    this.playTone({ freq: 620, endFreq: 860, duration: 0.16, type: 'sawtooth', gain: 0.16, delay: 0 })
    this.playTone({ freq: 860, endFreq: 560, duration: 0.18, type: 'sawtooth', gain: 0.16, delay: 0.17 })
  }

  playCleared() {
    this.playTone({ freq: 523.25, duration: 0.12, type: 'triangle', gain: 0.24, delay: 0 })
    this.playTone({ freq: 659.25, duration: 0.12, type: 'triangle', gain: 0.24, delay: 0.1 })
    this.playTone({ freq: 783.99, duration: 0.24, type: 'triangle', gain: 0.26, delay: 0.2 })
  }

  cycleRadio() {
    const nextIdx = (RADIO_MODES.indexOf(this.radioMode) + 1) % RADIO_MODES.length
    this.setRadio(RADIO_MODES[nextIdx])
    return this.radioMode
  }

  setRadio(mode) {
    this.radioMode = RADIO_MODES.includes(mode) ? mode : 'off'
    if (this.timerId !== null) {
      clearInterval(this.timerId)
      this.timerId = null
    }
    if (this.radioMode === 'off') return
    this.ensureContext()
    this.step = 0
    const intervalMs = this.radioMode === 'synth' ? 230 : 420
    this.triggerRadioStep()
    this.timerId = setInterval(() => this.triggerRadioStep(), intervalMs)
  }

  triggerRadioStep() {
    if (!this.ctx || !this.radioGain || this.ctx.state !== 'running') return
    const now = this.ctx.currentTime
    if (this.radioMode === 'synth') {
      // Iconic Vice/Bay synthwave 8-step bass + lead arpeggio in D minor
      const bass = [73.42, 73.42, 87.31, 87.31, 65.41, 65.41, 82.41, 98.0]
      const arp = [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 329.63, 440.0]
      const i = this.step % bass.length
      this.scheduleRadioNote(bass[i], 'sawtooth', 0.18, 0.21, 520, now)
      if (this.step % 2 === 0) {
        this.scheduleRadioNote(arp[(this.step >> 1) % arp.length], 'triangle', 0.09, 0.28, 1800, now)
      }
    } else if (this.radioMode === 'midnight') {
      // Smooth midnight lo-fi Rhodes chord progression
      const chords = [
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 349.23],
        [196.0, 246.94, 293.66, 392.0],
        [164.81, 196.0, 246.94, 329.63],
      ]
      const chord = chords[Math.floor(this.step / 4) % chords.length]
      if (this.step % 4 === 0) {
        chord.forEach((f) => this.scheduleRadioNote(f, 'sine', 0.055, 1.45, 900, now))
      } else if (this.step % 2 === 1) {
        this.scheduleRadioNote(chord[3] * 2, 'triangle', 0.032, 0.22, 1400, now)
      }
    }
    this.step++
  }

  scheduleRadioNote(freq, type, peakGain, duration, cutoffHz, startTime) {
    if (!this.ctx || !this.radioGain) return
    const osc = this.ctx.createOscillator()
    const filter = this.ctx.createBiquadFilter()
    const env = this.ctx.createGain()

    osc.type = type
    osc.frequency.setValueAtTime(freq, startTime)
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(cutoffHz, startTime)

    env.gain.setValueAtTime(0.0001, startTime)
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.025)
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration)

    osc.connect(filter)
    filter.connect(env)
    env.connect(this.radioGain)
    osc.start(startTime)
    osc.stop(startTime + duration + 0.03)
  }

  dispose() {
    if (this.timerId !== null) {
      clearInterval(this.timerId)
      this.timerId = null
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {})
      this.ctx = null
    }
  }
}
