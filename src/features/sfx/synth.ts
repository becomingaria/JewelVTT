/*
 * Small Web Audio building blocks shared by the sound engine
 * (dice/sfx.ts) and the sound library (sfx/library.ts).
 */

export type Ctx = AudioContext

export const TINY = 0.0001

/** Note frequency, counted in semitones from A4 (440 Hz) */
export const note = (semisFromA4: number) => 440 * Math.pow(2, semisFromA4 / 12)

let noiseBuffer: AudioBuffer | null = null

export function noise(c: Ctx): AudioBuffer {
    if (!noiseBuffer) {
        const len = c.sampleRate * 2
        noiseBuffer = c.createBuffer(1, len, c.sampleRate)
        const data = noiseBuffer.getChannelData(0)
        // 8-bit flavoured noise: sample-and-hold every few samples
        let v = 0
        for (let i = 0; i < len; i++) {
            if (i % 3 === 0) v = Math.random() * 2 - 1
            data[i] = v
        }
    }
    return noiseBuffer
}


/** One oscillator note with a click-free attack and exponential decay */
export function tone(
    c: Ctx,
    out: AudioNode,
    type: OscillatorType,
    f0: number,
    f1: number,
    t: number,
    dur: number,
    vol: number
) {
    const o = c.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(f0, t)
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
    const g = c.createGain()
    g.gain.setValueAtTime(TINY, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006)
    g.gain.exponentialRampToValueAtTime(TINY, t + dur)
    o.connect(g).connect(out)
    o.start(t)
    o.stop(t + dur + 0.03)
}

/** A burst of filtered noise */
export function hiss(
    c: Ctx,
    out: AudioNode,
    t: number,
    dur: number,
    vol: number,
    filter: { type: BiquadFilterType; f0: number; f1?: number; q?: number }
) {
    const src = c.createBufferSource()
    src.buffer = noise(c)
    const f = c.createBiquadFilter()
    f.type = filter.type
    f.Q.value = filter.q ?? 1
    f.frequency.setValueAtTime(filter.f0, t)
    if (filter.f1) f.frequency.exponentialRampToValueAtTime(filter.f1, t + dur)
    const g = c.createGain()
    g.gain.setValueAtTime(TINY, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004)
    g.gain.exponentialRampToValueAtTime(TINY, t + dur)
    src.connect(f).connect(g).connect(out)
    src.start(t, Math.random() * 1.5)
    src.stop(t + dur + 0.03)
}


/**
 * A soft "bloop": a sine that glides from f0 to f1, rounded off by a
 * low-pass filter, with a gentle attack and a smooth decay.
 */
export function bloop(
    c: Ctx,
    out: AudioNode,
    t: number,
    o: { f0: number; f1?: number; dur?: number; vol?: number; glide?: number; type?: OscillatorType; cutoff?: number }
) {
    const dur = o.dur ?? 0.12
    const f1 = o.f1 ?? o.f0
    const osc = c.createOscillator()
    osc.type = o.type ?? "sine"
    osc.frequency.setValueAtTime(o.f0, t)
    if (f1 !== o.f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + (o.glide ?? dur * 0.6))
    const lp = c.createBiquadFilter()
    lp.type = "lowpass"
    lp.frequency.value = o.cutoff ?? 2600
    lp.Q.value = 0.5
    const g = c.createGain()
    g.gain.setValueAtTime(TINY, t)
    g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, t + 0.012)
    g.gain.exponentialRampToValueAtTime(TINY, t + dur)
    osc.connect(lp).connect(g).connect(out)
    osc.start(t)
    osc.stop(t + dur + 0.05)
}

/** A held sine with a slow wobble (vibrato), for "something is off" */
export function wobble(
    c: Ctx,
    out: AudioNode,
    t: number,
    o: { f: number; dur: number; vol: number; rate: number; depth: number }
) {
    const osc = c.createOscillator()
    osc.type = "sine"
    osc.frequency.value = o.f
    const lfo = c.createOscillator()
    lfo.frequency.value = o.rate
    const lfoGain = c.createGain()
    lfoGain.gain.value = o.depth
    lfo.connect(lfoGain).connect(osc.frequency)
    const lp = c.createBiquadFilter()
    lp.type = "lowpass"
    lp.frequency.value = 1600
    const g = c.createGain()
    g.gain.setValueAtTime(TINY, t)
    g.gain.exponentialRampToValueAtTime(o.vol, t + 0.04)
    g.gain.setValueAtTime(o.vol, t + o.dur * 0.5)
    g.gain.exponentialRampToValueAtTime(TINY, t + o.dur)
    osc.connect(lp).connect(g).connect(out)
    osc.start(t)
    lfo.start(t)
    osc.stop(t + o.dur + 0.05)
    lfo.stop(t + o.dur + 0.05)
}
