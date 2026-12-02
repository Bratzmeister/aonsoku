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
import { Switch } from '@/app/components/ui/switch'
import { useVisualizerStore } from '@/store/visualizer.store'

export function VisualizerSettings() {
  const { t } = useTranslation()
  const { enabled, setEnabled } = useVisualizerStore()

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
      </Content>
      <ContentSeparator />
    </Root>
  )
}
