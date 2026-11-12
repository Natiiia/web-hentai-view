import Layout from '@/components/Layout'
import ChineseFilterButton from '@/components/ChineseFilterButton'
import GalleryList from '@/components/GalleryList'
import SearchHistoryList from '@/components/SearchHistoryList'
import useSearchHistory from '@/hooks/useSearchHistory'
import { Box, useMediaQuery } from '@mui/material'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import { useRouter } from 'next/router'
import React, { useState } from 'react'
const MobileSearch = () => {
  const router = useRouter()
  const [chinese, setChinese] = useState(router.query.chinese !== '0')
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
      void router.push('/[gid]/[token]', `/${gallery[1]}/${gallery[2]}`)
      return
    }
    void router.replace({
      pathname: '/result',
      query: { f_search: text, chinese: chinese ? '1' : '0' },
    })
  }
  return (
    <Layout
      title="搜索"
      searchChinese={chinese}
      mobileActions={
        <ChineseFilterButton compact selected={chinese} onChange={setChinese} />
      }
    >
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
    </Layout>
  )
}
const Search = () => {
  const wide = useMediaQuery('(min-width:768px)')
  const [t] = useTranslation()
  return wide ? (
    <Layout title={t('Search')} showAvatar showSearch>
      <GalleryList mode="index" />
    </Layout>
  ) : (
    <MobileSearch />
  )
}
export default Search
export async function getStaticProps({ locale }: { locale: string }) {
  return { props: { ...(await serverSideTranslations(locale)) } }
}
