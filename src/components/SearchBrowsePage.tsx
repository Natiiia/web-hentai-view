import { useSplitBrowse } from '@/context/SplitBrowse'
import Layout from '@/components/Layout'
import ChineseFilterButton from '@/components/ChineseFilterButton'
import SearchHistoryList from '@/components/SearchHistoryList'
import useSearchHistory from '@/hooks/useSearchHistory'
import { Box } from '@mui/material'
import { useRouter } from 'next/router'
import React from 'react'
import GalleryList from '@/components/GalleryList'
import { withChinese } from '@/utils/searchQuery'
const SearchHistoryContent = ({ chinese }: { chinese: boolean }) => {
  const router = useRouter()
  const split = useSplitBrowse()
  const history = useSearchHistory()
  const search = async (value: string) => {
    const text = value.trim()
    if (!text) {
      void router.replace({ pathname: '/search', query: { chinese: chinese ? '1' : '0' } })
      return
    }
    try {
      await history.add(text)
    } catch (_) {}
    const gallery = text.match(
      /^https?:\/\/(?:e-hentai|exhentai)\.org\/g\/(\d+)\/([a-z0-9]+)/i
    )
    if (gallery) {
      if (split) split.open({ gid: gallery[1], token: gallery[2], title: text })
      else void router.push('/[gid]/[token]', `/${gallery[1]}/${gallery[2]}`)
      return
    }
    void router.replace({
      pathname: '/result',
      query: { f_search: text, chinese: chinese ? '1' : '0' },
    })
  }
  return (
      <Box
        sx={{
          maxWidth: 720,
          mx: 'auto',
        }}
      >
        <SearchHistoryList
          searches={history.searches}
          ready={history.ready}
          error={history.error}
          onSearch={(value) => void search(value)}
          onRemove={(value) => void history.remove(value)}
        />
      </Box>
  )
}
export default function SearchBrowsePage() {
  const router = useRouter()
  const chinese = router.query.chinese !== '0'
  const results = router.pathname === '/result'
  const query = typeof router.query.f_search === 'string' ? router.query.f_search : ''
  const effectiveQuery = withChinese(query, chinese)
  const changeChinese = (value: boolean) => void router.replace({
    pathname: router.pathname,
    query: { ...router.query, chinese: value ? '1' : '0' },
  }, undefined, { shallow: true, scroll: false })
  return (
    <Layout title={results ? query : '搜索'} searchChinese={chinese}
      mobileActions={<ChineseFilterButton compact selected={chinese} onChange={changeChinese} />}>
      {results
        ? router.isReady && <GalleryList key={effectiveQuery} mode="index" f_search={effectiveQuery} />
        : <SearchHistoryContent chinese={chinese} />}
    </Layout>
  )
}
