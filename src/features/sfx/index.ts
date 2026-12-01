import type { FeatureModule } from "../types"
import { prefsStore } from "../prefs"
import { setSoundOn } from "../sound"
import { SoundWatcher } from "./SoundWatcher"
import "./sfx.css"

/*
 * Feature: sfx. The soft sound library (library.ts), the background sound
 * watcher, and the sound on/off button in the top bar (SoundToggle, mounted
 * by TopBar). Sounds stay silent until the viewer turns sound on.
 * See src/features/README.md.
 */
export const feature: FeatureModule = {
    id: "sfx",
    AppLayer: SoundWatcher,
    commands: [
        {
            id: "sfx:toggle",
            label: "Turn sound on or off",
            keywords: "mute unmute audio speaker volume effects",
            run: () => setSoundOn(!prefsStore.get().sound),
        },
    ],
}
