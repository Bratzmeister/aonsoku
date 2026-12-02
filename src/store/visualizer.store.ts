import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type VisualizerStyle = 'halo' | 'bars' | 'scope' | 'fire' | 'plasma'

export const VISUALIZER_STYLES: VisualizerStyle[] = [
  'halo',
  'bars',
  'scope',
  'fire',
  'plasma',
]

interface IVisualizerStore {
  enabled: boolean
  style: VisualizerStyle
  setEnabled: (enabled: boolean) => void
  setStyle: (style: VisualizerStyle) => void
}

export const useVisualizerStore = create<IVisualizerStore>()(
  persist(
    (set) => ({
      enabled: true,
      style: 'halo',
      setEnabled: (enabled) => set({ enabled }),
      setStyle: (style) => set({ style }),
    }),
    {
      name: 'visualizer_store',
      version: 3,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<IVisualizerStore>
        if (version < 3) state.style = 'halo'
        return state as IVisualizerStore
      },
    },
  ),
)
