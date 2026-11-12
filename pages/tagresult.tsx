import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import { mutate } from 'swr'
import { Alert, Box, Button, Typography } from '@mui/material'
import Layout from '@/components/Layout'
import BubbleReveal from '@/components/BubbleReveal'
import ChineseFilterButton from '@/components/ChineseFilterButton'
import GalleryList from '@/components/GalleryList'
import { glassSurface, BUBBLE_SIZE, BUBBLE_RADIUS } from '@/components/mobileGlass'
import { withChinese, exactTagQuery } from '@/utils/searchQuery'
import { axios } from '@/apis'
import { profileId } from '@/utils/viewerProfile'

export default function TagResult() {
  const router = useRouter()
  const id = profileId()
  const tag = typeof router.query.tag === 'string' ? router.query.tag.trim() : ''
  const chinese = router.query.chinese !== '0'
  const effectiveQuery = withChinese(exactTagQuery(tag), chinese)
  const [saveError, setSaveError] = useState('')
  const changeChinese = (value: boolean) => void router.replace({
    pathname: '/tagresult', query: { ...router.query, chinese: value ? '1' : '0' },
  }, undefined, { shallow: true, scroll: false })
  useEffect(() => {
    if (!router.isReady || !tag) return
    let active = true
    setSaveError('')
    void axios.post('/ehentaiview/api/reading-history/tags', { tag }, { timeout: 10000 })
      .then(() => { if (active) return mutate(`/ehentaiview/api/reading-history/tags?viewer=${encodeURIComponent(id)}`) })
      .catch(() => { if (active) setSaveError('标签记录保存失败，请重新进入此标签重试') })
    return () => { active = false }
  }, [router.isReady, tag, id])
  return <Layout title={tag || '标签结果'} showAvatar
    showBack={{ pathname: '/tags', query: { chinese: chinese ? '1' : '0' } }}
    mobileLeading={<BubbleReveal><Box data-bubble-secondary sx={theme => ({
      ...glassSurface(theme), flex: '1 1 auto', minWidth: 0, maxWidth: 420,
      height: BUBBLE_SIZE, boxSizing: 'border-box', borderRadius: BUBBLE_RADIUS,
      px: '12px', display: 'flex', alignItems: 'center',
    })}><Typography noWrap title={tag} sx={{ minWidth: 0, fontSize: 13, fontWeight: 550, overflow: 'hidden', textOverflow: 'ellipsis' }}>{tag}</Typography></Box></BubbleReveal>}
    mobileActions={<ChineseFilterButton compact selected={chinese} onChange={changeChinese} />}>
    <Box sx={{ display: 'none', '@media (min-width:768px)': { display: 'flex' }, alignItems: 'center', gap: 1, p: 1 }}>
      <Button onClick={() => void router.replace({ pathname: '/tags', query: { chinese: chinese ? '1' : '0' } })}>最近标签</Button>
      <ChineseFilterButton selected={chinese} onChange={changeChinese} />
      <Typography sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{tag}</Typography>
    </Box>
    {saveError && <Alert severity="warning">{saveError}</Alert>}
    {router.isReady && (tag
      ? <GalleryList key={effectiveQuery} mode="index" f_search={effectiveQuery} />
      : <Typography sx={{ p: 3, textAlign: 'center' }}>请选择一个标签。</Typography>)}
  </Layout>
}
export async function getStaticProps({ locale }: { locale: string }) {
  return { props: { ...(await serverSideTranslations(locale)) } }
}
