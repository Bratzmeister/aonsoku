import { Share2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/app/components/ui/button'
import { SimpleTooltip } from '@/app/components/ui/simple-tooltip'
import { usePlayerStore } from '@/store/player.store'
import { useShareDialog } from '@/store/ui.store'

interface PlayerShareButtonProps {
  disabled: boolean
}

export function PlayerShareButton({ disabled }: PlayerShareButtonProps) {
  const { t } = useTranslation()
  const { id, title, artist } = usePlayerStore(
    (state) => state.songlist.currentSong,
  )
  const { setTarget, setModalOpen } = useShareDialog()

  function handleShare() {
    if (!id) return

    setTarget({ type: 'song', id, title, subtitle: artist })
    setModalOpen(true)
  }

  return (
    <SimpleTooltip text={t('player.tooltips.share', { song: title, artist })}>
      <Button
        variant="ghost"
        className="rounded-full w-10 h-10 p-3 text-secondary-foreground"
        disabled={disabled || !id}
        onClick={handleShare}
        data-testid="player-share-button"
      >
        <Share2 className="w-5 h-5" />
      </Button>
    </SimpleTooltip>
  )
}
