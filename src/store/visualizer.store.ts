import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type VisualizerStyle = 'bars' | 'scope' | 'fire' | 'plasma'

export const VISUALIZER_STYLES: VisualizerStyle[] = [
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
      style: 'bars',
      setEnabled: (enabled) => set({ enabled }),
      setStyle: (style) => set({ style }),
    }),
    { name: 'visualizer_store', version: 2 },
  ),
)
