import { ColorSettings } from './colors'
import { FullscreenSettings } from './fullscreen'
import { ThemeSettingsPicker } from './theme'
import { VisualizerSettings } from './visualizer'

export function Appearance() {
  return (
    <div className="space-y-4">
      <FullscreenSettings />
      <VisualizerSettings />
      <ColorSettings />
      <ThemeSettingsPicker />
    </div>
  )
}
