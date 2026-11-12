import { Box, Button, Typography } from '@mui/material'
import Layout from '@/components/Layout'
import Loading from '@/components/Loading'
import useGallery from '@/hooks/useGallery'
import { GalleryDetailBody } from '@/components/GalleryDetailContent'
import { NextPage } from 'next'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import { useRouter } from 'next/router'
import React from 'react'

const Detail: NextPage = () => {
  const router = useRouter()
  const gid = router.query.gid as string
  const token = router.query.token as string
  const [t] = useTranslation()

  const { data, error, mutate } = useGallery({ url: `/${gid}/${token}` })

  if (error || data?.error) {
    return <Layout title="详情暂不可用" fullScreen showBack>
      <Box sx={{ minHeight: '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, px: 3, textAlign: 'center' }}>
        <Typography>无法加载作品详情，作品可能已删除、无访问权限或网络暂时不可用。</Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button onClick={() => router.back()}>返回列表</Button>
          <Button onClick={() => void mutate()}>重试</Button>
        </Box>
      </Box>
    </Layout>
  }
  if (!data) {
    return (
      <Layout title={t('Loading') + '...'} fullScreen showBack>
        <Loading />
      </Layout>
    )
  }

  return (
    <Layout title={data.info.title} showBack style={{ paddingTop: 16 }}>
      <Box
        sx={{
          '@media (max-width:767px)': {
            paddingTop: 'calc(env(safe-area-inset-top, 0px) + 56px)',
            paddingLeft: '12px', paddingRight: '12px',
          },
        }}
      >
        <GalleryDetailBody data={data} url={`/${gid}/${token}`} />
      </Box>
    </Layout>
  )
}

export default Detail
export async function getStaticProps({ locale }: { locale: string }) {
  return {
    props: {
      ...(await serverSideTranslations(locale)),
    },
  }
}

export async function getStaticPaths() {
  return {
    paths: [],
    fallback: 'blocking',
  }
}
