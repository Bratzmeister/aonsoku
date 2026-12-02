import { useTranslation } from 'react-i18next'
import {
  Content,
  ContentItem,
  ContentItemForm,
  ContentItemTitle,
  ContentSeparator,
  Header,
  HeaderDescription,
  HeaderTitle,
  Root,
} from '@/app/components/settings/section'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/app/components/ui/select'
import { Switch } from '@/app/components/ui/switch'
import {
  useVisualizerStore,
  VISUALIZER_STYLES,
  type VisualizerStyle,
} from '@/store/visualizer.store'

export function VisualizerSettings() {
  const { t } = useTranslation()
  const { enabled, style, setEnabled, setStyle } = useVisualizerStore()

  return (
    <Root>
      <Header>
        <HeaderTitle>{t('settings.appearance.visualizer.group')}</HeaderTitle>
        <HeaderDescription>
          {t('settings.appearance.visualizer.description')}
        </HeaderDescription>
      </Header>
      <Content>
        <ContentItem>
          <ContentItemTitle>
            {t('settings.appearance.visualizer.bigPlayer.label')}
          </ContentItemTitle>
          <ContentItemForm>
            <Switch checked={enabled} onCheckedChange={setEnabled} />
          </ContentItemForm>
        </ContentItem>
        <ContentItem>
          <ContentItemTitle>
            {t('settings.appearance.visualizer.style.label')}
          </ContentItemTitle>
          <ContentItemForm>
            <Select
              value={style}
              onValueChange={(value) => setStyle(value as VisualizerStyle)}
            >
              <SelectTrigger className="w-[220px] h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VISUALIZER_STYLES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {t(`settings.appearance.visualizer.styles.${item}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </ContentItemForm>
        </ContentItem>
      </Content>
      <ContentSeparator />
    </Root>
  )
}
