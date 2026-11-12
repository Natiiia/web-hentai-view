import { useBookProgress } from '@/context/ReadingHistory'
export default function useComicReadPageHistory(key: string) {
  return useBookProgress(key)
}
