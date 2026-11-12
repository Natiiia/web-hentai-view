import RecentHistoryRows from '@/components/RecentHistoryRows'
import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import useSWR from 'swr'
import { Alert, Box, Typography } from '@mui/material'
import Layout from '@/components/Layout'
import Loading from '@/components/Loading'
import ChineseFilterButton from '@/components/ChineseFilterButton'
import { axios } from '@/apis'
import { profileId } from '@/utils/viewerProfile'

const Tags = () => {
  const router = useRouter()
  const id = profileId()
  const [deleteError, setDeleteError] = useState('')
  const [removing, setRemoving] = useState('')
  const chinese = router.query.chinese !== '0'
  const legacyTag = typeof router.query.tag === 'string' ? router.query.tag.trim() : ''
  useEffect(() => {
    if (router.isReady && legacyTag) void router.replace({ pathname: '/tagresult', query: { ...router.query, tag: legacyTag } })
  }, [router.isReady, legacyTag])
  const changeChinese = (value: boolean) => void router.replace({ pathname: '/tags', query: { chinese: value ? '1' : '0' } }, undefined, { shallow: true, scroll: false })
  const { data, error, mutate } = useSWR<{ tags: string[] }>(
    `/ehentaiview/api/reading-history/tags?viewer=${encodeURIComponent(id)}`,
    async (url) => {
      const response = await axios.get(url, { timeout: 10000 })
      if (response.data.error) throw new Error('读取标签记录失败')
      return response.data
    },
    { revalidateOnFocus: true, errorRetryCount: 1 }
  )
  const removeTag = async (value: string) => {
    if (removing) return
    setRemoving(value)
    setDeleteError('')
    try {
      const response = await axios.delete(
        '/ehentaiview/api/reading-history/tags',
        {
          data: { tag: value },
          timeout: 10000,
        }
      )
      if (response.data.error) throw new Error(response.data.message)
      await mutate(response.data, false)
    } catch (_) {
      setDeleteError('标签记录删除失败，请重试')
    } finally {
      setRemoving('')
    }
  }

  if (legacyTag) return <Layout title="标签"><Loading /></Layout>
  return <Layout title="标签" showAvatar mobileActions={<ChineseFilterButton compact selected={chinese} onChange={changeChinese} />}>
    <Box sx={{ p: 1, display: { xs: 'none', md: 'block' } }}><ChineseFilterButton selected={chinese} onChange={changeChinese} /></Box>
    {(deleteError || error) && <Alert severity="warning">{deleteError || '读取服务器标签记录失败'}</Alert>}
        <Box sx={{ px: 1.5, pb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, minHeight: 48, px: .5, mb: 1 }}>
            <Typography sx={{ fontSize: 12, lineHeight: '18px', color: 'text.disabled' }}>最近访问的标签（最多 100 条）</Typography>
            {data && <Typography sx={{ fontSize: 12, color: 'text.disabled', flexShrink: 0 }}>{data.tags.length} 条</Typography>}
          </Box>
          {!data && !error && <Typography sx={{ p: 2, fontSize: 13, color: 'text.secondary' }}>正在读取标签记录…</Typography>}
          {data && !data.tags.length && <Typography sx={{ p: 2, fontSize: 13, color: 'text.secondary' }}>暂无标签记录，点击作品详情中的标签即可记录。</Typography>}
          <RecentHistoryRows values={data?.tags || []} kind="tag" disabled={!!removing}
            onSelect={value => void router.push({ pathname: '/tagresult', query: { tag: value, chinese: chinese ? '1' : '0' } })}
            onRemove={value => void removeTag(value)} />
        </Box>
  </Layout>
}
export default Tags
export async function getStaticProps({ locale }: { locale: string }) {
  return { props: { ...(await serverSideTranslations(locale)) } }
}
