import Layout from '@/components/Layout'
import ChineseFilterButton from '@/components/ChineseFilterButton'
import { withChinese } from '@/utils/searchQuery'
import GalleryList from '@/components/GalleryList'
import { Box } from '@mui/material'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import { useRouter } from 'next/router'
import React from 'react'

const Result = () => {
  const router = useRouter()

  const f_search =
    typeof router.query.f_search === 'string' ? router.query.f_search : ''
  const chinese = router.query.chinese !== '0'
  const effectiveQuery = withChinese(f_search, chinese)

  const changeChinese = (value: boolean) =>
    void router.replace(
      {
        pathname: router.pathname,
        query: { ...router.query, chinese: value ? '1' : '0' },
      },
      undefined,
      { shallow: true }
    )
  return (
    <Layout
      title={f_search}
      mobileActions={
        <ChineseFilterButton
          compact
          selected={chinese}
          onChange={changeChinese}
        />
      }
    >
      <Box
        sx={{
          p: 1,
          display: 'none',
          '@media (min-width:768px)': { display: 'block' },
        }}
      >
        <ChineseFilterButton
          selected={chinese}
          onChange={(value) =>
            void router.replace(
              {
                pathname: router.pathname,
                query: { ...router.query, chinese: value ? '1' : '0' },
              },
              undefined,
              { shallow: true }
            )
          }
        />
      </Box>
      {router.isReady && (
        <GalleryList
          key={effectiveQuery}
          mode="index"
          f_search={effectiveQuery}
        />
      )}
    </Layout>
  )
}

export default Result

export async function getStaticProps({ locale }: { locale: string }) {
  return {
    props: {
      ...(await serverSideTranslations(locale)),
    },
  }
}
