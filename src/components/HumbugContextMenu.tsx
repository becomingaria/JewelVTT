import React, { useEffect, useLayoutEffect, useRef } from "react"
import type {
    Point,
    HumbugContextMenuOption,
    Humbug,
} from "../types/humbug.types"
import { Icon } from "./Icon"
import { FEATURES } from "../features/registry"
import { FeatureIcon } from "../features/host/FeatureIcon"
import { PLAYER_ALLOWED, netRoleStore } from "../features/view-state"
import { ACTION_SFX, playSfx } from "../features/sound"
import "./HumbugContextMenu.css"

interface HumbugContextMenuProps {
    position: Point
    isOpen: boolean
    humbug: Humbug | null
    onClose: () => void
    onAction: (action: string, humbugId: string) => void
    /** The token's image is already in "My Party" */
    inParty?: boolean
    /** Focus the first option on open (keyboard users arriving from the radial menu's "More…") */
    autoFocus?: boolean
}

export const HumbugContextMenu: React.FC<HumbugContextMenuProps> = ({
    position,
    isOpen,
    humbug,
    onClose,
    onAction,
    inParty = false,
    autoFocus = false,
}) => {
    const menuRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (isOpen && humbug) playSfx("open")
    }, [isOpen, humbug?.id]) // eslint-disable-line react-hooks/exhaustive-deps

    // Fit the menu in view: cap its height (the options scroll), then flip or
    // slide it so no edge runs off the board. Positions are relative to the
    // board container, so convert through its on-screen box.
    useLayoutEffect(() => {
        const el = menuRef.current
        if (!el) return
        const fit = () => {
            const pad = 8
            const parent = el.offsetParent as HTMLElement | null
            const origin = parent?.getBoundingClientRect() ?? { left: 0, top: 0, right: innerWidth, bottom: innerHeight }
            // The board clips what overflows it, so fit the visible part of the board
            const area = {
                left: Math.max(0, origin.left) + pad,
                top: Math.max(0, origin.top) + pad,
                right: Math.min(window.innerWidth, origin.right) - pad,
                bottom: Math.min(window.innerHeight, origin.bottom) - pad,
            }
            el.style.maxHeight = `${Math.max(120, area.bottom - area.top)}px`
            el.style.left = `${position.x}px`
            el.style.top = `${position.y}px`
            const { width, height } = el.getBoundingClientRect()
            let left = origin.left + position.x
            let top = origin.top + position.y
            if (left + width > area.right) left = left - width
            if (top + height > area.bottom) top = area.bottom - height
            left = Math.max(area.left, Math.min(area.right - width, left))
            top = Math.max(area.top, top)
            // `left`/`top` are relative to the board container's padding box
            el.style.left = `${left - origin.left - (parent?.clientLeft ?? 0)}px`
            el.style.top = `${top - origin.top - (parent?.clientTop ?? 0)}px`
        }
        fit()
        // Focus only once it's on-screen, or the browser scrolls the board to reach it
        if (autoFocus) el.querySelector<HTMLElement>(".humbug-context-menu-option")?.focus({ preventScroll: true })
        // Icons and fonts can change its size after the first paint
        const ro = new ResizeObserver(fit)
        ro.observe(el)
        window.addEventListener("resize", fit)
        return () => {
            ro.disconnect()
            window.removeEventListener("resize", fit)
        }
    }, [position.x, position.y, isOpen, humbug?.id, autoFocus])

    // The board zooms on the wheel; over the menu the wheel scrolls the list
    useLayoutEffect(() => {
        const el = menuRef.current
        if (!el) return
        const stop = (e: WheelEvent) => e.stopPropagation()
        el.addEventListener("wheel", stop, { passive: true })
        return () => el.removeEventListener("wheel", stop)
    }, [isOpen, humbug?.id])

    if (!isOpen || !humbug) return null

    const player = netRoleStore.get() === "player"
    const getContextMenuOptions = (): HumbugContextMenuOption[] => {
        // A connected player only gets light and vision (feature items below)
        if (player) return []
        const baseOptions: HumbugContextMenuOption[] = [
            { label: "Edit", action: "edit", icon: "edit" },
            ...(humbug.type === "token"
                ? [
                      inParty
                          ? { label: "Remove from Party", action: "removeFromParty" as const, icon: "token" as const }
                          : { label: "Add to Party", action: "addToParty" as const, icon: "token" as const },
                  ]
                : []),
            {
                label: humbug.locked ? "Unlock" : "Lock",
                action: humbug.locked ? "unlock" : "lock",
                icon: humbug.locked ? "unlock" : "lock",
            },
            { label: "Bring to Front", action: "bringToFront", icon: "to-front" },
            { label: "Send to Back", action: "sendToBack", icon: "to-back" },
            { label: "Bring Forward", action: "bringForward", icon: "forward" },
            { label: "Send Backward", action: "sendBackward", icon: "backward" },
            { label: "Delete", action: "delete", icon: "trash" },
        ]

        return baseOptions
    }

    const handleOptionClick = (action: string) => {
        const sfx = ACTION_SFX[action]
        if (sfx) playSfx(sfx)
        onAction(action, humbug.id)
        onClose()
    }

    const options = getContextMenuOptions()

    return (
        <>
            {/* Backdrop to close menu */}
            <div className='humbug-context-menu-backdrop' onClick={onClose} />

            {/* Context Menu */}
            <div
                ref={menuRef}
                className='humbug-context-menu'
                style={{
                    left: position.x,
                    top: position.y,
                }}
            >
                <div className='humbug-context-menu-header'>
                    <span>Humbug Options</span>
                </div>
                <div className='humbug-context-menu-options'>
                    {options.map((option) => (
                        <button
                            key={option.action}
                            className={`humbug-context-menu-option ${
                                option.action === "delete" ? "danger" : ""
                            }`}
                            onClick={() => handleOptionClick(option.action)}
                        >
                            <span className='option-icon'>
                                <Icon name={option.icon} />
                            </span>
                            <span className='option-label'>{option.label}</span>
                        </button>
                    ))}
                    {/* Entries contributed by features (light, HP, layers...) */}
                    {FEATURES.flatMap((f) => f.humbugMenu ?? [])
                        .filter((item) => (!item.when || item.when(humbug)) && (!player || PLAYER_ALLOWED.menu(item.id)))
                        .map((item) => (
                            <button
                                key={item.id}
                                className='humbug-context-menu-option'
                                onClick={() => {
                                    item.run(humbug)
                                    onClose()
                                }}
                            >
                                <span className='option-icon'>
                                    <FeatureIcon icon={item.icon} />
                                </span>
                                <span className='option-label'>{item.label}</span>
                            </button>
                        ))}
                </div>
            </div>
        </>
    )
}
