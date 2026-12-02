import {
  Copy,
  Download,
  Loader2,
  Mail,
  SquareArrowOutUpRight,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'react-toastify'
import { getDownloadUrl } from '@/api/httpClient'
import { Button } from '@/app/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/app/components/ui/dialog'
import { Input } from '@/app/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/app/components/ui/select'
import { useDownload } from '@/app/hooks/use-download'
import { subsonic } from '@/service/subsonic'
import { useShareDialog } from '@/store/ui.store'
import { isDesktop } from '@/utils/desktop'

const EXPIRY_OPTIONS = ['1', '7', '30', '0']

function appLinkFor(type: string, id: string) {
  return `aonsoku://open?type=${type}&id=${encodeURIComponent(id)}`
}

export function ShareDialog() {
  const { t } = useTranslation()
  const { target, modalOpen, setModalOpen, reset } = useShareDialog()
  const { downloadBrowser, downloadDesktop } = useDownload()
  const [expiry, setExpiry] = useState('7')
  const [link, setLink] = useState('')
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)

  const itemTitle = target ? target.title : ''
  const itemSubtitle = target?.subtitle ?? ''
  const appLink = target ? appLinkFor(target.type, target.id) : ''

  useEffect(() => {
    if (!target) return

    setExpiry('7')
    setLink('')
    setFailed(false)
  }, [target])

  useEffect(() => {
    if (!modalOpen || !target) return

    let cancelled = false
    const days = Number(expiry)

    setLoading(true)
    setFailed(false)

    subsonic.share
      .create({
        id: target.id,
        description: target.title,
        expiresAt:
          days > 0 ? Date.now() + days * 24 * 60 * 60 * 1000 : undefined,
      })
      .then((entry) => {
        if (cancelled) return
        if (entry?.url) {
          setLink(entry.url)
        } else {
          setFailed(true)
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [modalOpen, target, expiry])

  async function copyToClipboard(value: string, message: string) {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(message)
    } catch {
      toast.error(t('share.copyError'))
    }
  }

  function handleOpenChange(open: boolean) {
    setModalOpen(open)
    if (!open) reset()
  }

  function handleEmail() {
    const subject = t('share.emailSubject', { title: itemTitle })
    const body = t('share.emailBody', {
      title: itemTitle,
      url: link || appLink,
    })
    window.open(
      `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
    )
  }

  function handleOpenBrowser() {
    if (link) window.open(link, '_blank')
  }

  function handleDownload() {
    if (!target || target.type !== 'song') return

    const url = getDownloadUrl(target.id)
    if (isDesktop()) {
      downloadDesktop(url, target.id)
    } else {
      downloadBrowser(url, target.id)
    }
  }

  const expiryLabel = (value: string) => {
    if (value === '0') return t('share.never')
    return t('share.days', { count: Number(value) })
  }

  return (
    <Dialog open={modalOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('share.title')}</DialogTitle>
          <DialogDescription>
            {target && (
              <span className="flex flex-col">
                <span className="text-foreground font-medium">{itemTitle}</span>
                {itemSubtitle && <span>{itemSubtitle}</span>}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">{t('share.publicLink')}</span>
          <div className="flex items-center gap-2">
            <Input
              readOnly
              value={
                loading ? t('share.creating') : link || t('share.unavailable')
              }
              className="font-mono text-xs"
              data-testid="share-public-link"
            />
            <Button
              variant="outline"
              size="icon"
              disabled={!link || loading}
              onClick={() => copyToClipboard(link, t('share.copied'))}
              aria-label={t('share.copy')}
            >
              <Copy className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              disabled={!link || loading}
              onClick={handleOpenBrowser}
              aria-label={t('share.open')}
            >
              <SquareArrowOutUpRight className="h-4 w-4" />
            </Button>
          </div>
          {failed && <p className="text-xs text-red-500">{t('share.error')}</p>}
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              {t('share.expires')}
            </span>
            <Select value={expiry} onValueChange={setExpiry}>
              <SelectTrigger className="w-[130px] h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXPIRY_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {expiryLabel(option)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {loading && (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            )}
          </div>
          <Button
            variant="secondary"
            disabled={!appLink}
            onClick={() => copyToClipboard(appLink, t('share.copiedApp'))}
          >
            {t('share.copyApp')}
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={handleEmail}
            disabled={!link && !appLink}
          >
            <Mail className="h-4 w-4" />
            {t('share.email')}
          </Button>
          {target?.type === 'song' && (
            <Button
              variant="outline"
              className="gap-2"
              onClick={handleDownload}
              data-testid="share-download"
            >
              <Download className="h-4 w-4" />
              {t('share.download')}
            </Button>
          )}
          <span className="text-xs text-muted-foreground">
            {t('share.hint')}
          </span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
