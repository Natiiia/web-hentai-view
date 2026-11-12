import { axios } from '@/apis'
import { FavoritesInfoProps } from '@/interface/favorites'
import useSWR from 'swr'
const useFavoritesInfo = () => {
  const res = useSWR('/ehentaiview/api/favorites/info', async (url) => {
    const res = await axios.get<{ error: boolean; list: FavoritesInfoProps[] }>(
      url
    )
    if (res.data.error || !Array.isArray(res.data.list) || res.data.list.length < 2) {
      throw new Error('Favorites unavailable')
    }
    return res.data.list
  })
  return res
}

export default useFavoritesInfo
