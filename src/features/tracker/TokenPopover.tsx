import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import type { TokenHumbug } from "../../types/humbug.types"
import { humbugsStore, useCamera, useHumbugs } from "../board-bridge"
import { useStore } from "../store"
import { useTableMode } from "../view-state"
import { CONDITIONS, HP_BAND_LABEL, conditionLabel, hpBand, parseConditions } from "./logic"
import { popoverStore } from "./state"
import { playSfx } from "../sound"
import {
    changeHp,
    clearConditions,
    clearHp,
    damageOf,
    isToken,
    nameOf,
    setHpCurrent,
    setConditions,
    setDamage,
    setHpMaximum,
    sideOf,
    toggleCondition,
} from "./actions"
import { ConditionGlyph } from "./icons"

const close = () => popoverStore.set(null)

/** A token's conditions as they are now (not as of the last render) */
const byIdConditions = (id: string) => {
    const h = humbugsStore.get().find((x) => x.id === id)
    return isToken(h) ? (h.conditions ?? []) : []
}

/** A token without hit points yet: set its maximum first */
const NoHp: React.FC<{ token: TokenHumbug }> = ({ token }) => {
    const [maxText, setMaxText] = useState("8")
    const maxId = useId()
    const maxN = Math.round(Number(maxText))
    const maxOk = Number.isFinite(maxN) && maxN >= 1 && maxN <= 999
    return (
        <form
            className='tracker-pop-row'
            onSubmit={(e) => {
                e.preventDefault()
                if (maxOk) setHpMaximum(token.id, maxN)
            }}
        >
            <p className='tracker-pop-note'>No hit points yet.</p>
            <label htmlFor={maxId}>Max HP</label>
            <input
                id={maxId}
                className='tracker-num'
                type='number'
                min={1}
                max={999}
                value={maxText}
                onChange={(e) => setMaxText(e.target.value)}
            />
            <button type='submit' className='tracker-btn' disabled={!maxOk}>
                Set
            </button>
        </form>
    )
}

/** The two conditions with their own tick box (and their own picture on the token) */
const FLAGGED = [
    { id: "unconscious", label: "Unconscious" },
    { id: "dead", label: "Dead" },
] as const
const isFlagged = (c: string) => FLAGGED.some((f) => f.id === c)

/**
 * Conditions under the damage counter: a comma-separated box for any
 * condition (listed or the table's own) plus Unconscious and Dead boxes.
 * The box applies on Enter or when it loses focus; `ref` gets that apply.
 */
const ConditionsField = React.forwardRef<(() => void) | null, { token: TokenHumbug }>(({ token }, ref) => {
    const conditions = token.conditions ?? []
    const listed = conditions.filter((c) => !isFlagged(c))
    const shown = listed.map(conditionLabel).join(", ")
    const [text, setText] = useState(shown)
    const editing = useRef(false)
    const id = useId()

    useEffect(() => {
        if (!editing.current) setText(shown)
    }, [shown])

    const apply = () => {
        editing.current = false
        const typed = parseConditions(text).filter((c) => !isFlagged(c))
        // Typing "dead" or "unconscious" ticks its box
        const flags = FLAGGED.map((f) => f.id).filter(
            (f) => conditions.includes(f) || parseConditions(text).includes(f)
        )
        setConditions(token.id, [...typed, ...flags])
        setText(typed.map(conditionLabel).join(", "))
    }
    React.useImperativeHandle(ref, () => () => {
        if (editing.current) apply()
    })

    const toggle = (flag: string) => {
        if (editing.current) apply()
        const cur = byIdConditions(token.id)
        setConditions(token.id, cur.includes(flag) ? cur.filter((c) => c !== flag) : [...cur, flag])
    }

    return (
        <div className='tracker-dmg-conds'>
            <label htmlFor={id} className='tracker-pop-note'>
                Condition(s)
            </label>
            <input
                id={id}
                className='tracker-text tracker-dmg-condtext'
                type='text'
                autoComplete='off'
                placeholder='poisoned, prone, hexed…'
                title='Separate conditions with commas'
                value={text}
                onChange={(e) => {
                    editing.current = true
                    setText(e.target.value)
                }}
                onBlur={() => editing.current && apply()}
            />
            <div className='tracker-pop-row'>
                {FLAGGED.map((f) => (
                    <label key={f.id} className={`tracker-cond ${conditions.includes(f.id) ? "on" : ""}`}>
                        <input type='checkbox' checked={conditions.includes(f.id)} onChange={() => toggle(f.id)} />
                        <ConditionGlyph id={f.id} size={18} />
                        <span>{f.label}</span>
                    </label>
                ))}
            </div>
        </div>
    )
})
ConditionsField.displayName = "ConditionsField"

/**
 * Damage counter: a running tally of damage dealt, no hit points needed.
 * −10 / −5 / − / + / +5 / +10 change the total at once; typing a number sets it and
 * "+7" adds to it (Enter or leaving the box applies).
 */
const DamageBody: React.FC<{ token: TokenHumbug }> = ({ token }) => {
    const total = damageOf(token)
    const [text, setText] = useState(String(total))
    const totalId = useId()
    const typing = useRef(false)
    /** Applies whatever is typed in the conditions box */
    const condRef = useRef<(() => void) | null>(null)

    // Follow changes from the buttons, undo or another table
    useEffect(() => {
        if (!typing.current) setText(String(total))
    }, [total])

    const bump = (d: number) => {
        typing.current = false
        setDamage(token.id, total + d)
        setText(String(Math.max(0, total + d)))
    }
    const commit = () => {
        typing.current = false
        const t = text.trim()
        const m = /^([+-])\s*(\d+)$/.exec(t)
        const next = m ? total + (m[1] === "+" ? 1 : -1) * Number(m[2]) : Number(t)
        if (t !== "" && Number.isFinite(next)) setDamage(token.id, next)
        setText(String(Math.max(0, Math.min(9999, Math.round(Number.isFinite(next) && t !== "" ? next : total)))))
    }

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault()
                commit()
                condRef.current?.()
                close()
            }}
        >
            <label htmlFor={totalId} className='tracker-pop-note'>
                Total damage taken
            </label>
            <div className='tracker-dmg' role='group' aria-label='Damage total'>
                <button type='button' className='tracker-btn' aria-label='10 less damage' onClick={() => bump(-10)} disabled={total <= 0}>
                    −10
                </button>
                <button type='button' className='tracker-btn' aria-label='5 less damage' onClick={() => bump(-5)} disabled={total <= 0}>
                    −5
                </button>
                <button type='button' className='tracker-btn' aria-label='1 less damage' onClick={() => bump(-1)} disabled={total <= 0}>
                    −
                </button>
                <input
                    id={totalId}
                    data-autofocus
                    className='tracker-num tracker-dmg-num'
                    type='text'
                    inputMode='numeric'
                    autoComplete='off'
                    title='Type a total, or +7 to add 7'
                    value={text}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => {
                        typing.current = true
                        setText(e.target.value.replace(/[^0-9+\-\s]/g, ""))
                    }}
                    onBlur={() => typing.current && commit()}
                    onKeyDown={(e) => {
                        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                            e.preventDefault()
                            bump((e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 5 : 1))
                        }
                    }}
                />
                <button type='button' className='tracker-btn' aria-label='1 more damage' onClick={() => bump(1)}>
                    +
                </button>
                <button type='button' className='tracker-btn' aria-label='5 more damage' onClick={() => bump(5)}>
                    +5
                </button>
                <button type='button' className='tracker-btn' aria-label='10 more damage' onClick={() => bump(10)}>
                    +10
                </button>
            </div>
            <ConditionsField token={token} ref={condRef} />
            <div className='tracker-pop-row tracker-pop-row--end'>
                <button type='button' className='tracker-link' disabled={total <= 0} onClick={() => bump(-total)}>
                    Reset to 0
                </button>
                <button type='submit' className='tracker-btn'>
                    Done
                </button>
            </div>
        </form>
    )
}

/** Hit points: quick damage/heal, a custom amount, and the maximum */
const HpBody: React.FC<{ token: TokenHumbug; showNumbers: boolean }> = ({ token, showNumbers }) => {
    const hp = token.hp
    const [amount, setAmount] = useState("")
    const [maxText, setMaxText] = useState(String(hp?.max ?? 8))
    const maxId = useId()
    const amountId = useId()

    useEffect(() => setMaxText(String(token.hp?.max ?? 8)), [token.hp?.max])

    const n = Math.abs(Math.round(Number(amount)))
    const amountOk = amount.trim() !== "" && Number.isFinite(n) && n > 0
    const maxN = Math.round(Number(maxText))
    const maxOk = Number.isFinite(maxN) && maxN >= 1 && maxN <= 999

    const setMax = (e?: React.FormEvent) => {
        e?.preventDefault()
        if (maxOk) setHpMaximum(token.id, maxN)
    }

    if (!hp) return <NoHp token={token} />
    const band = hpBand(hp.current, hp.max)
    const dead = token.conditions?.includes("dead")

    return (
        <>
            <p className={`tracker-pop-readout tracker-hp--${band}`} aria-live='polite'>
                {showNumbers ? (
                    <>
                        <strong>{hp.current}</strong> / {hp.max}
                        <span className='tracker-pop-band'> {HP_BAND_LABEL[band]}</span>
                    </>
                ) : (
                    <strong>{HP_BAND_LABEL[band]}</strong>
                )}
            </p>
            <div className='tracker-pop-row' role='group' aria-label='Quick damage and healing'>
                {[-5, -1, 1, 5].map((d) => (
                    <button
                        key={d}
                        type='button'
                        className={`tracker-btn tracker-btn--${d < 0 ? "harm" : "heal"}`}
                        aria-label={d < 0 ? `Damage ${-d}` : `Heal ${d}`}
                        onClick={() => changeHp(token.id, d)}
                    >
                        {d < 0 ? `−${-d}` : `+${d}`}
                    </button>
                ))}
            </div>
            <form
                className='tracker-pop-row'
                onSubmit={(e) => {
                    e.preventDefault()
                    if (amountOk) changeHp(token.id, -n)
                }}
            >
                <label htmlFor={amountId}>Amount</label>
                <input
                    id={amountId}
                    className='tracker-num'
                    type='number'
                    min={1}
                    inputMode='numeric'
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                />
                <button type='submit' className='tracker-btn tracker-btn--harm' disabled={!amountOk}>
                    Damage
                </button>
                <button
                    type='button'
                    className='tracker-btn tracker-btn--heal'
                    disabled={!amountOk}
                    onClick={() => amountOk && changeHp(token.id, n)}
                >
                    Heal
                </button>
            </form>
            <form className='tracker-pop-row' onSubmit={setMax}>
                <label htmlFor={maxId}>Max HP</label>
                <input
                    id={maxId}
                    className='tracker-num'
                    type='number'
                    min={1}
                    max={999}
                    value={maxText}
                    onChange={(e) => setMaxText(e.target.value)}
                />
                <button type='submit' className='tracker-btn' disabled={!maxOk || maxN === hp.max}>
                    Set max
                </button>
                <button type='button' className='tracker-btn' onClick={() => setHpCurrent(token.id, hp.max)}>
                    Full
                </button>
            </form>
            {hp.current === 0 && !dead && (
                <div className='tracker-pop-suggest' role='status'>
                    <ConditionGlyph id='dead' size={16} />
                    <span>At 0 HP. Mark as dead?</span>
                    <button type='button' className='tracker-btn' onClick={() => toggleCondition(token.id, "dead")}>
                        Mark dead
                    </button>
                </div>
            )}
            <div className='tracker-pop-row tracker-pop-row--end'>
                <button type='button' className='tracker-link' onClick={() => clearHp(token.id)}>
                    Remove HP from this token
                </button>
            </div>
        </>
    )
}

/** Conditions checklist */
const ConditionsBody: React.FC<{ token: TokenHumbug }> = ({ token }) => {
    const on = new Set(token.conditions ?? [])
    return (
        <>
            <fieldset className='tracker-conds'>
                <legend className='tracker-sr'>Conditions</legend>
                {CONDITIONS.map((c) => (
                    <label key={c.id} className={`tracker-cond ${on.has(c.id) ? "on" : ""}`} title={c.hint}>
                        <input type='checkbox' checked={on.has(c.id)} onChange={() => toggleCondition(token.id, c.id)} />
                        <ConditionGlyph id={c.id} size={18} />
                        <span>{c.label}</span>
                    </label>
                ))}
            </fieldset>
            <div className='tracker-pop-row tracker-pop-row--end'>
                <button
                    type='button'
                    className='tracker-btn'
                    disabled={!on.size}
                    onClick={() => clearConditions(token.id)}
                >
                    Clear all
                </button>
            </div>
        </>
    )
}

/** Small panel next to a token, opened from its right-click menu */
export const TokenPopover: React.FC = () => {
    const pop = useStore(popoverStore)
    const humbugs = useHumbugs()
    const camera = useCamera()
    const tableMode = useTableMode()
    const ref = useRef<HTMLDivElement>(null)
    const returnFocus = useRef<HTMLElement | null>(null)
    const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
    const titleId = useId()

    const token = pop ? humbugs.find((h) => h.id === pop.id) : undefined

    // Follow the token as the board pans and zooms
    useLayoutEffect(() => {
        if (!pop || !ref.current) return
        const el = document.querySelector(`[data-humbug-id="${CSS.escape(pop.id)}"]`)
        const box = ref.current.getBoundingClientRect()
        const vw = window.innerWidth
        const vh = window.innerHeight
        if (!el) {
            setPos({ left: (vw - box.width) / 2, top: 80 })
            return
        }
        const r = el.getBoundingClientRect()
        let left = r.right + 12
        if (left + box.width > vw - 8) left = r.left - box.width - 12
        left = Math.max(8, Math.min(vw - box.width - 8, left))
        const top = Math.max(68, Math.min(vh - box.height - 8, r.top + r.height / 2 - box.height / 2))
        setPos((p) => (p && p.left === left && p.top === top ? p : { left, top }))
    }, [pop, camera, token])

    // Move focus in on open, give it back on close
    useEffect(() => {
        if (!pop) return
        playSfx("open", { soft: true })
        returnFocus.current = document.activeElement as HTMLElement | null
        const t = window.setTimeout(() => {
            const box = ref.current
            const first =
                box?.querySelector<HTMLElement>("[data-autofocus]") ?? box?.querySelector<HTMLElement>("button, input")
            first?.focus()
        }, 0)
        return () => {
            window.clearTimeout(t)
            const back = returnFocus.current
            if (back && back !== document.body && document.contains(back)) back.focus()
            playSfx("close", { soft: true })
        }
    }, [pop?.id, pop?.kind]) // eslint-disable-line react-hooks/exhaustive-deps

    // Click elsewhere closes it (it isn't modal)
    useEffect(() => {
        if (!pop) return
        const onDown = (e: PointerEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) close()
        }
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") close()
        }
        window.addEventListener("pointerdown", onDown, true)
        window.addEventListener("keydown", onKey)
        return () => {
            window.removeEventListener("pointerdown", onDown, true)
            window.removeEventListener("keydown", onKey)
        }
    }, [pop])

    // The token went away (deleted, scene switched): close
    useEffect(() => {
        if (pop && !isToken(token)) close()
    }, [pop, token])

    if (!pop || !isToken(token)) return null
    const name = nameOf(token)
    const showNumbers = !tableMode || sideOf(token) === "party"

    return (
        <div
            ref={ref}
            className='tracker-pop'
            role='dialog'
            aria-labelledby={titleId}
            style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0 }}
        >
            <div className={`tracker-pop-inner tracker-panel ${pop.kind === "damage" ? "tracker-pop-inner--wide" : ""}`}>
                <div className='tracker-pop-head'>
                    <h2 id={titleId} className='tracker-title'>
                        {pop.kind === "hp" ? "Hit points" : pop.kind === "damage" ? "Damage & conditions" : "Conditions"}
                        <span className='tracker-pop-name'>{name}</span>
                    </h2>
                    <button type='button' className='tracker-icon-btn' aria-label='Close' onClick={close}>
                        ×
                    </button>
                </div>
                {pop.kind === "hp" ? (
                    <HpBody key={token.id} token={token} showNumbers={showNumbers} />
                ) : pop.kind === "damage" ? (
                    <DamageBody key={token.id} token={token} />
                ) : (
                    <ConditionsBody token={token} />
                )}
            </div>
        </div>
    )
}
