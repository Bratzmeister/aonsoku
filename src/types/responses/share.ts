export interface ShareEntry {
  id: string
  url: string
  description?: string
  expires?: string
  created?: string
  lastVisited?: string
  visitCount?: number
  entry?: unknown[]
}

export interface SharesPayload {
  share?: ShareEntry[] | ShareEntry
}

export interface SharesResponse {
  shares?: SharesPayload
}

export type ShareTargetType = 'song' | 'album' | 'playlist'

export interface ShareTarget {
  type: ShareTargetType
  id: string
  title: string
  subtitle?: string
}
