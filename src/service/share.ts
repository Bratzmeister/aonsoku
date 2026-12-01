import { httpClient } from '@/api/httpClient'
import { ShareEntry, SharesResponse } from '@/types/responses/share'

interface CreateShareParams {
  id: string
  description?: string
  /** Expiration timestamp in milliseconds since the epoch. Omit for never. */
  expiresAt?: number
}

function normalize(data: SharesResponse | undefined): ShareEntry[] {
  const share = data?.shares?.share
  if (!share) return []

  return Array.isArray(share) ? share : [share]
}

async function create({ id, description, expiresAt }: CreateShareParams) {
  const response = await httpClient<SharesResponse>('/createShare', {
    method: 'GET',
    query: {
      id,
      description,
      expires: expiresAt ? Math.floor(expiresAt).toString() : undefined,
    },
  })

  return normalize(response?.data)[0]
}

async function getAll() {
  const response = await httpClient<SharesResponse>('/getShares', {
    method: 'GET',
  })

  return normalize(response?.data)
}

async function remove(id: string) {
  const response = await httpClient<Record<string, never>>('/deleteShare', {
    method: 'GET',
    query: { id },
  })

  return response !== undefined
}

export const share = {
  create,
  getAll,
  remove,
}
