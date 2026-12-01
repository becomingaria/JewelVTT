import { useEffect } from "react"
import { humbugsStore, selectionStore } from "../board-bridge"
import { playSfx, type SfxName } from "../sound"
import { TOAST_EVENT, type ToastItem } from "../../utils/toast"

/*
 * Background sounds, found by watching rather than by editing every action:
 *  - selection: select / select-many / deselect
 *  - the board's objects: place (added), delete (removed), move (positions
 *    changed between pressing and releasing the pointer)
 *  - any other button: a soft tap, or switch on/off for switches
 *  - toasts: notice, done ("Saved…"), can't do that (errors)
 * All are "soft": they give way to a deliberate sound played close by.
 */

/** More objects than this appearing or vanishing at once is a board load */
const WHOLESALE = 8

const soft = (name: SfxName) => playSfx(name, { soft: true })

/** Switch state after a click: true/false for switches, null for plain buttons */
function switchState(el: Element): boolean | null {
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) return el.checked
    const pressed = el.getAttribute("aria-pressed")
    if (pressed === "true" || pressed === "false") return pressed === "true"
    const sw = el.getAttribute("role") === "switch" ? el : el.querySelector("[role=switch]")
    const checked = sw?.getAttribute("aria-checked")
    if (checked === "true" || checked === "false") return checked === "true"
    return null
}

export const SoundWatcher: React.FC = () => {
    useEffect(() => {
        // ----------------------------------------------------- selection
        let prevSel = new Set(selectionStore.get())
        const offSel = selectionStore.subscribe(() => {
            const next = new Set(selectionStore.get())
            const added = [...next].filter((id) => !prevSel.has(id)).length
            const had = prevSel.size
            prevSel = next
            if (!next.size) {
                if (had) soft("deselect")
            } else if (added >= 2) soft("select-many")
            else if (added === 1) soft("select")
        })

        // ------------------------------------------- objects on the board
        const posKey = (p: { x: number; y: number }) => `${Math.round(p.x)},${Math.round(p.y)}`
        const snapshot = () => new Map(humbugsStore.get().map((h) => [h.id, posKey(h.position)]))
        let prev = snapshot()
        const offHumbugs = humbugsStore.subscribe(() => {
            const next = snapshot()
            let added = 0
            let removed = 0
            next.forEach((_, id) => !prev.has(id) && added++)
            prev.forEach((_, id) => !next.has(id) && removed++)
            const loading = added > WHOLESALE || removed > WHOLESALE || (prev.size === 0 && added > 1)
            prev = next
            if (loading) return
            if (removed) soft("delete")
            else if (added) soft("place")
        })

        // Moves: compare positions from pointer down to pointer up (drags
        // update positions every frame, so only the drop makes a sound)
        let atDown: Map<string, string> | null = null
        const onDown = () => {
            atDown = snapshot()
        }
        const onUp = () => {
            const before = atDown
            atDown = null
            if (!before) return
            setTimeout(() => {
                const now = snapshot()
                for (const [id, key] of now) {
                    const was = before.get(id)
                    if (was !== undefined && was !== key) return soft("move")
                }
            }, 0)
        }

        // ------------------------------------------------------- buttons
        const onClick = (e: MouseEvent) => {
            const t = e.target as Element | null
            const el = t?.closest?.(
                "button, [role=button], [role=menuitem], [role=tab], [role=switch], input[type=checkbox], input[type=radio], summary"
            )
            if (!el || (el as HTMLButtonElement).disabled) return
            // Read switches after the app has flipped them
            setTimeout(() => {
                const on = switchState(el)
                soft(on === null ? "ui" : on ? "toggle-on" : "toggle-off")
            }, 0)
        }

        // -------------------------------------------------------- toasts
        const onToast = (e: Event) => {
            const t = (e as CustomEvent<ToastItem>).detail
            if (!t) return
            if (t.kind === "error") soft("error")
            else soft(/^saved\b|\bsaved\b/i.test(t.message) ? "success" : "notify")
        }

        window.addEventListener("pointerdown", onDown, true)
        window.addEventListener("pointerup", onUp, true)
        document.addEventListener("click", onClick, true)
        window.addEventListener(TOAST_EVENT, onToast)
        return () => {
            offSel()
            offHumbugs()
            window.removeEventListener("pointerdown", onDown, true)
            window.removeEventListener("pointerup", onUp, true)
            document.removeEventListener("click", onClick, true)
            window.removeEventListener(TOAST_EVENT, onToast)
        }
    }, [])
    return null
}
