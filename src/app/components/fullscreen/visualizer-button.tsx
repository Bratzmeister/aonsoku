import { MonitorPlay } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/app/components/ui/button'
import { SimpleTooltip } from '@/app/components/ui/simple-tooltip'
import { useVisualizerMode } from '@/store/ui.store'

export function VisualizerModeButton() {
  const { t } = useTranslation()
  const { setOpen } = useVisualizerMode()

  return (
    <SimpleTooltip text={t('fullscreen.visualizerMode')}>
      <Button
        variant="ghost"
        className="rounded-full w-10 h-10 p-2 text-secondary-foreground"
        onClick={() => setOpen(true)}
        data-testid="visualizer-mode-button"
        aria-label={t('fullscreen.visualizerMode')}
      >
        <MonitorPlay className="w-5 h-5" />
      </Button>
    </SimpleTooltip>
  )
}
