export interface ImageDownloadJob {
  id: string
  gid: string
  token: string
  title: string
  thumb: string
  source?: 'download' | 'upload'
  category?: string
  state: 'queued' | 'running' | 'paused' | 'error' | 'done'
  total: number
  completed: number
  failed: number
  rating: number | null
  progress: number | null
  folder?: string
  message: string
  canRead: boolean
  canRetry: boolean
  canStart?: boolean
  createdAt: number
}
