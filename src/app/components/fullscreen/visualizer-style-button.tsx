import { AudioLines } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/app/components/ui/button'
import { SimpleTooltip } from '@/app/components/ui/simple-tooltip'
import {
  useVisualizerStore,
  VISUALIZER_STYLES,
  type VisualizerStyle,
} from '@/store/visualizer.store'

const STYLE_ORDER = VISUALIZER_STYLES

export function VisualizerStyleButton() {
  const { t } = useTranslation()
  const { style, setStyle } = useVisualizerStore()

  const cycle = () => {
    const index = STYLE_ORDER.indexOf(style)
    setStyle(STYLE_ORDER[(index + 1) % STYLE_ORDER.length] as VisualizerStyle)
  }

  return (
    <SimpleTooltip
      text={`${t('fullscreen.visualizer')}: ${t(`settings.appearance.visualizer.styles.${style}`)}`}
    >
      <Button
        variant="ghost"
        className="rounded-full w-10 h-10 p-2 text-secondary-foreground"
        onClick={cycle}
        data-testid="visualizer-style-button"
        aria-label={t('fullscreen.visualizer')}
      >
        <AudioLines className="w-5 h-5" />
      </Button>
    </SimpleTooltip>
  )
}
