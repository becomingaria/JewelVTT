import React from "react"
import { usePrefs } from "../prefs"
import { setSoundOn } from "../sound"
import { IconFrame } from "../host/FeatureIcon"

/** Speaker with sound waves (on) or a cross (off), on the shared 24×24 grid */
export const SpeakerIcon: React.FC<{ on: boolean }> = ({ on }) => (
    <IconFrame>
        <path d='M4 9h4l5-4v14l-5-4H4Z' />
        {on ? (
            <>
                <path d='M16 9.5a3.5 3.5 0 0 1 0 5' />
                <path d='M18.5 7a7 7 0 0 1 0 10' />
            </>
        ) : (
            <path d='M16.5 9.5l5 5M21.5 9.5l-5 5' />
        )}
    </IconFrame>
)

/** Sound on/off, in the top bar next to the 2D / 2.5D switch */
export const SoundToggle: React.FC = () => {
    const { sound } = usePrefs()
    const label = sound ? "Sound on" : "Sound off"
    return (
        <button
            type='button'
            className={`sound-toggle ${sound ? "on" : ""}`}
            aria-pressed={sound}
            aria-label='Sound'
            title={`${label}. Click to turn sound ${sound ? "off" : "on"}`}
            onClick={() => setSoundOn(!sound)}
        >
            <SpeakerIcon on={sound} />
        </button>
    )
}
