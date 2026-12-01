import { bloop, hiss, note, wobble, type Ctx } from "./synth"

/*
 * The soft sound library: round, "bloopy" interface sounds that are easy to
 * listen to all session. Sines with small pitch glides, filtered soft, short,
 * and quiet; a little room echo is added by the engine (softRoom).
 *
 * Each entry says when it plays. Themed sounds that imitate real things
 * (dice, doors, torches, pages) live in dice/sfx.ts.
 *
 * Pitches stay in one key (C major) so sounds that overlap never clash.
 */

const C5 = note(3)
const D5 = note(5)
const E5 = note(7)
const G5 = note(10)
const A5 = note(12)
const C6 = note(15)
const E6 = note(19)
const G6 = note(22)
const C4 = note(-9)
const G4 = note(-2)
const E4 = note(-5)

export type SoftSoundName =
    | "ui"
    | "select"
    | "select-many"
    | "deselect"
    | "menu-open"
    | "menu-close"
    | "open"
    | "close"
    | "toggle-on"
    | "toggle-off"
    | "place"
    | "move"
    | "delete"
    | "lock"
    | "unlock"
    | "raise"
    | "lower"
    | "undo"
    | "redo"
    | "damage"
    | "heal"
    | "condition"
    | "condition-off"
    | "sleep"
    | "dead"
    | "success"
    | "notify"
    | "error"
    | "alert"
    | "turn"

export interface SoftSound {
    name: SoftSoundName
    /** Short name for the sound list in Settings */
    label: string
    /** When it plays */
    when: string
    make: (c: Ctx, out: AudioNode, t: number) => void
}

/** Several bloops in a row, `gap` seconds apart */
const run = (c: Ctx, out: AudioNode, t: number, notes: number[], gap: number, dur: number, vol: number) =>
    notes.forEach((f, i) => bloop(c, out, t + i * gap, { f0: f * 0.94, f1: f, dur, vol, glide: 0.03 }))

export const SOFT_LIBRARY: SoftSound[] = [
    // ------------------------------------------------------------- picking
    {
        name: "select",
        label: "Select",
        when: "Picking up a token or object",
        make: (c, out, t) => {
            bloop(c, out, t, { f0: G5 * 0.8, f1: G5, dur: 0.09, vol: 0.2, glide: 0.04 })
            bloop(c, out, t + 0.05, { f0: C6 * 0.85, f1: C6, dur: 0.11, vol: 0.14, glide: 0.04 })
        },
    },
    {
        name: "select-many",
        label: "Select many",
        when: "Box-selecting or selecting several things at once",
        make: (c, out, t) => run(c, out, t, [E5, G5, C6], 0.04, 0.1, 0.13),
    },
    {
        name: "deselect",
        label: "Deselect",
        when: "Clicking away so nothing is selected",
        make: (c, out, t) => bloop(c, out, t, { f0: G5, f1: D5, dur: 0.1, vol: 0.09 }),
    },
    {
        name: "ui",
        label: "Tap",
        when: "Any other button: a tiny soft tap",
        make: (c, out, t) => bloop(c, out, t, { f0: A5 * 0.92, f1: A5, dur: 0.06, vol: 0.1, glide: 0.02 }),
    },
    // --------------------------------------------------------------- menus
    {
        name: "menu-open",
        label: "Menu open",
        when: "Right-click menu (the ring) opens",
        make: (c, out, t) => {
            bloop(c, out, t, { f0: C5 * 0.7, f1: G5, dur: 0.14, vol: 0.18, glide: 0.08 })
            bloop(c, out, t + 0.07, { f0: C6, dur: 0.08, vol: 0.06 })
        },
    },
    {
        name: "menu-close",
        label: "Menu close",
        when: "Closing the ring without picking anything",
        make: (c, out, t) => bloop(c, out, t, { f0: G5, f1: C5 * 0.8, dur: 0.12, vol: 0.1, glide: 0.08 }),
    },
    {
        name: "open",
        label: "Panel open",
        when: "A popup or panel opens (damage, hit points, menus)",
        make: (c, out, t) => {
            bloop(c, out, t, { f0: E5 * 0.9, f1: E5, dur: 0.1, vol: 0.15, glide: 0.04 })
            bloop(c, out, t + 0.06, { f0: A5 * 0.9, f1: A5, dur: 0.12, vol: 0.12, glide: 0.04 })
        },
    },
    {
        name: "close",
        label: "Panel close",
        when: "A popup or panel closes",
        make: (c, out, t) => {
            bloop(c, out, t, { f0: A5, f1: A5 * 0.9, dur: 0.08, vol: 0.1 })
            bloop(c, out, t + 0.05, { f0: E5, f1: E5 * 0.9, dur: 0.1, vol: 0.08 })
        },
    },
    {
        name: "toggle-on",
        label: "Switch on",
        when: "Turning a switch or tool on",
        make: (c, out, t) => run(c, out, t, [E5, A5], 0.06, 0.08, 0.13),
    },
    {
        name: "toggle-off",
        label: "Switch off",
        when: "Turning a switch or tool off",
        make: (c, out, t) => run(c, out, t, [A5, E5], 0.06, 0.08, 0.11),
    },
    // --------------------------------------------------------------- board
    {
        name: "place",
        label: "Place",
        when: "A token or object lands on the board",
        make: (c, out, t) => {
            bloop(c, out, t, { f0: G4 * 1.4, f1: C4, dur: 0.18, vol: 0.32, glide: 0.06, cutoff: 1400 })
            bloop(c, out, t, { f0: G5, f1: C5, dur: 0.08, vol: 0.06, glide: 0.05 })
        },
    },
    {
        name: "move",
        label: "Move",
        when: "Dropping a token after dragging it",
        make: (c, out, t) => bloop(c, out, t, { f0: C5 * 1.1, f1: G4, dur: 0.1, vol: 0.16, glide: 0.05, cutoff: 1800 }),
    },
    {
        name: "delete",
        label: "Delete",
        when: "Removing a token or object",
        make: (c, out, t) => {
            bloop(c, out, t, { f0: C6, f1: C4, dur: 0.2, vol: 0.16, glide: 0.16 })
            hiss(c, out, t + 0.04, 0.14, 0.03, { type: "lowpass", f0: 1400, f1: 300 })
        },
    },
    {
        name: "lock",
        label: "Lock",
        when: "Locking an object in place",
        make: (c, out, t) => {
            run(c, out, t, [G5, C5], 0.06, 0.09, 0.14)
            hiss(c, out, t + 0.09, 0.02, 0.05, { type: "bandpass", f0: 3200, q: 4 })
        },
    },
    {
        name: "unlock",
        label: "Unlock",
        when: "Unlocking an object",
        make: (c, out, t) => {
            hiss(c, out, t, 0.02, 0.05, { type: "bandpass", f0: 3200, q: 4 })
            run(c, out, t + 0.02, [C5, G5], 0.06, 0.09, 0.14)
        },
    },
    {
        name: "raise",
        label: "Bring forward",
        when: "Bringing an object to the front",
        make: (c, out, t) => bloop(c, out, t, { f0: C5, f1: C6, dur: 0.13, vol: 0.14, glide: 0.1 }),
    },
    {
        name: "lower",
        label: "Send back",
        when: "Sending an object to the back",
        make: (c, out, t) => bloop(c, out, t, { f0: C6, f1: C5, dur: 0.13, vol: 0.12, glide: 0.1 }),
    },
    {
        name: "undo",
        label: "Undo",
        when: "Undo",
        make: (c, out, t) => run(c, out, t, [C6, A5, E5], 0.045, 0.07, 0.1),
    },
    {
        name: "redo",
        label: "Redo",
        when: "Redo",
        make: (c, out, t) => run(c, out, t, [E5, A5, C6], 0.045, 0.07, 0.1),
    },
    // ------------------------------------------------------------- tracker
    {
        name: "damage",
        label: "Damage",
        when: "Adding damage to a token",
        make: (c, out, t) => {
            bloop(c, out, t, { f0: E4 * 1.3, f1: E4 * 0.55, dur: 0.17, vol: 0.3, glide: 0.08, cutoff: 1200 })
            hiss(c, out, t, 0.05, 0.04, { type: "lowpass", f0: 700 })
        },
    },
    {
        name: "heal",
        label: "Heal",
        when: "Taking damage back off, or healing",
        make: (c, out, t) => {
            bloop(c, out, t, { f0: G5 * 0.9, f1: C6, dur: 0.12, vol: 0.12, glide: 0.06 })
            bloop(c, out, t + 0.07, { f0: E6, dur: 0.14, vol: 0.06 })
        },
    },
    {
        name: "condition",
        label: "Condition",
        when: "A token gains a condition",
        make: (c, out, t) => wobble(c, out, t, { f: E5, dur: 0.38, vol: 0.12, rate: 7, depth: 18 }),
    },
    {
        name: "condition-off",
        label: "Condition gone",
        when: "A token loses its conditions",
        make: (c, out, t) => bloop(c, out, t, { f0: A5, f1: C6 * 1.12, dur: 0.1, vol: 0.11, glide: 0.06 }),
    },
    {
        name: "sleep",
        label: "Unconscious",
        when: "A token is knocked unconscious",
        make: (c, out, t) =>
            [C6, A5, G5].forEach((f, i) => bloop(c, out, t + i * 0.16, { f0: f, f1: f * 0.97, dur: 0.3, vol: 0.09 })),
    },
    {
        name: "dead",
        label: "Dead",
        when: "A token is marked dead",
        make: (c, out, t) => {
            bloop(c, out, t, { f0: E4 * 1.02, f1: E4 * 0.96, dur: 0.32, vol: 0.2, cutoff: 1100 })
            bloop(c, out, t + 0.28, { f0: C4 * 1.02, f1: C4 * 0.94, dur: 0.55, vol: 0.22, cutoff: 900 })
        },
    },
    {
        name: "turn",
        label: "Next turn",
        when: "Initiative moves to the next combatant",
        make: (c, out, t) => {
            bloop(c, out, t, { f0: C5, dur: 0.25, vol: 0.16 })
            bloop(c, out, t + 0.12, { f0: G5, dur: 0.35, vol: 0.14 })
        },
    },
    // ------------------------------------------------------------ feedback
    {
        name: "success",
        label: "Done",
        when: "Something finished well (saved, added to the party)",
        make: (c, out, t) => run(c, out, t, [C5, E5, G5, C6], 0.055, 0.14, 0.11),
    },
    {
        name: "notify",
        label: "Notice",
        when: "A message pops up at the bottom of the screen",
        make: (c, out, t) => bloop(c, out, t, { f0: G5, f1: A5, dur: 0.14, vol: 0.1, glide: 0.05 }),
    },
    {
        name: "alert",
        label: "Knock",
        when: "Someone asks to join, or something needs you",
        make: (c, out, t) => {
            bloop(c, out, t, { f0: E6 * 0.98, f1: E6, dur: 0.28, vol: 0.12 })
            bloop(c, out, t + 0.2, { f0: C6 * 0.98, f1: C6, dur: 0.4, vol: 0.12 })
            bloop(c, out, t + 0.2, { f0: G6, dur: 0.2, vol: 0.03 })
        },
    },
    {
        name: "error",
        label: "Can't do that",
        when: "Something didn't work",
        make: (c, out, t) => {
            bloop(c, out, t, { f0: E4 * 1.05, f1: E4, dur: 0.12, vol: 0.18, type: "triangle", cutoff: 900 })
            bloop(c, out, t + 0.13, { f0: C4 * 1.05, f1: C4 * 0.96, dur: 0.2, vol: 0.18, type: "triangle", cutoff: 800 })
        },
    },
]

/** The themed sounds in dice/sfx.ts, listed for the sound list in Settings */
export const THEMED_LIST: { name: string; label: string; when: string }[] = [
    { name: "dice", label: "Dice", when: "Rolling dice" },
    { name: "dice-crit", label: "Natural 20", when: "A critical roll" },
    { name: "dice-fumble", label: "Natural 1", when: "A fumbled roll" },
    { name: "door", label: "Door", when: "Opening or closing a dungeon door" },
    { name: "page", label: "Page", when: "Turning a slide or the title card" },
    { name: "reveal", label: "Reveal", when: "Fog lifts, secrets are found" },
    { name: "torch-out", label: "Torch out", when: "A torch burns out" },
    { name: "chime", label: "Jewel", when: "Clicking the jewel in the top bar" },
]

export const SOFT_SOUNDS = Object.fromEntries(SOFT_LIBRARY.map((s) => [s.name, s.make])) as Record<
    SoftSoundName,
    SoftSound["make"]
>

/**
 * A small, warm room for the soft sounds: one short echo, filtered dark,
 * mixed in quietly. Returns the node to play into.
 */
export function softRoom(c: Ctx, out: AudioNode): AudioNode {
    const input = c.createGain()
    input.connect(out)
    const delay = c.createDelay(0.5)
    delay.delayTime.value = 0.085
    const fb = c.createGain()
    fb.gain.value = 0.28
    const tone = c.createBiquadFilter()
    tone.type = "lowpass"
    tone.frequency.value = 1800
    const wet = c.createGain()
    wet.gain.value = 0.22
    input.connect(delay)
    delay.connect(tone).connect(fb).connect(delay)
    tone.connect(wet).connect(out)
    return input
}
