import { prefsStore, setPref } from "./prefs"
import type { SoftSoundName } from "./sfx/library"

/*
 * Sound effects facade. Any feature may call playSfx(); it is silent unless
 * the viewer has turned sound on in Settings. The dice feature owns the
 * actual chiptune engine and registers it with registerSfxEngine().
 */

export type SfxName =
    /** The soft interface sounds: see sfx/library.ts for when each plays */
    | SoftSoundName
    | "dice"
    | "dice-crit"
    | "dice-fumble"
    | "door"
    | "page"
    | "reveal"
    | "torch-out"
    /** Soft bell (the jewel in the top bar) */
    | "chime"

type Engine = {
    play: (name: SfxName, volume: number) => void
    /** Ambient loop for the current scene; null stops it */
    ambient?: (loopId: string | null, volume: number) => void
}

let engine: Engine | null = null

export function registerSfxEngine(e: Engine) {
    engine = e
}

/**
 * Background sounds (soft: true) come from watching the board or from any
 * button press. They wait a moment and give way to a deliberate sound played
 * close by, so dragging a deleted token's selection away, or undoing a
 * deletion, makes one sound rather than three. When several background
 * sounds arrive together, the most telling one plays.
 */
const SOFT_RANK: SfxName[] = [
    "error",
    "success",
    "delete",
    "place",
    "move",
    "select-many",
    "select",
    "toggle-on",
    "toggle-off",
    "open",
    "close",
    "ui",
    "menu-close",
    "deselect",
    "notify",
]
const SOFT_WAIT = 40
const GIVE_WAY = 160
let lastHard = -1e9
let pendingSoft: SfxName[] = []
let softTimer: ReturnType<typeof setTimeout> | null = null

const lastEmit = new Map<SfxName, number>()

function emit(name: SfxName, force = false) {
    const p = prefsStore.get()
    if ((!p.sound && !force) || !engine) return
    // The same sound twice within 60 ms is one sound (the engine drops repeats too)
    const now = performance.now()
    if (now - (lastEmit.get(name) ?? -1e9) < 60) return
    lastEmit.set(name, now)
    // Development only: tests read which sounds played from window.__sfxLog
    if (import.meta.env.DEV) (window as { __sfxLog?: string[] }).__sfxLog?.push(name)
    try {
        engine.play(name, force && !p.sound ? 0.5 : p.volume)
    } catch {
        /* audio must never break the app */
    }
}

export function playSfx(name: SfxName, opts: { soft?: boolean } = {}) {
    if (!prefsStore.get().sound || !engine) return
    if (!opts.soft) {
        lastHard = performance.now()
        emit(name)
        return
    }
    pendingSoft.push(name)
    if (softTimer) return
    // Measured from the request, not the timer: a busy page can fire it late
    const since = performance.now()
    softTimer = setTimeout(() => {
        softTimer = null
        const batch = pendingSoft
        pendingSoft = []
        if (lastHard > since - GIVE_WAY) return
        const rank = (n: SfxName) => {
            const i = SOFT_RANK.indexOf(n)
            return i < 0 ? 99 : i
        }
        const best = batch.reduce((a, b) => (rank(b) < rank(a) ? b : a))
        emit(best)
    }, SOFT_WAIT)
}

/** What each right-click menu action sounds like */
export const ACTION_SFX: Record<string, SfxName> = {
    lock: "lock",
    unlock: "unlock",
    bringToFront: "raise",
    bringForward: "raise",
    sendToBack: "lower",
    sendBackward: "lower",
    delete: "delete",
    addToParty: "success",
    removeFromParty: "toggle-off",
}

/** Play one sound now, even with sound off (the sound list in Settings) */
export function previewSfx(name: SfxName) {
    lastHard = performance.now()
    emit(name, true)
}

/** The speaker button: sound on or off for this viewer */
export function setSoundOn(on: boolean) {
    setPref("sound", on)
    if (on) playSfx("toggle-on")
}

export function setAmbient(loopId: string | null) {
    const p = prefsStore.get()
    if (!engine?.ambient) return
    try {
        engine.ambient(p.sound && p.ambient ? loopId : null, p.volume)
    } catch {
        /* ignore */
    }
}
