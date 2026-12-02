import { ShareTarget } from '@/types/responses/share'

interface IVisualizerMode {
  open: boolean
  setOpen: (open: boolean) => void
}

interface IShareDialog {
  target: ShareTarget | null
  setTarget: (target: ShareTarget) => void
  modalOpen: boolean
  setModalOpen: (open: boolean) => void
  reset: () => void
}

interface ISongInfo {
  songId: string
  setSongId: (id: string) => void
  modalOpen: boolean
  setModalOpen: (open: boolean) => void
  reset: () => void
}

export interface IUiContext {
  songInfo: ISongInfo
  share: IShareDialog
  visualizerMode: IVisualizerMode
}
