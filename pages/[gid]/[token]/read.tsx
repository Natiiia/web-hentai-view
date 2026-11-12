import { retainReaderBook, releaseReaderBook } from '@/utils/bookResourceCache'
import { bubbleButton } from '@/components/mobileGlass'
import { Back } from '@/components/StrokeIcons'
import { Alert, Button, Box, IconButton } from '@mui/material'
import Loading from '@/components/Loading'
import useComicReadPageHistory from '@/hooks/useComicReadPageHistory'
import useComicData from '@/hooks/useComicData'
import ComicHorizontalList from '@/widgets/comic/ComicHorizontalList'
import { NextPage } from 'next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import { useRouter } from 'next/router'
import React, { useEffect } from 'react'
const Read: NextPage = () => {
  const router = useRouter()
  const gid = router.query.gid as string
  const token = router.query.token as string
  const [readingPage] = useComicReadPageHistory(`/${gid}/${token}/read`)
  const current = router.query.current
    ? parseInt(router.query.current as string)
    : readingPage ?? -1
  useEffect(() => {
    const book = `/${gid}/${token}${router.query.local === '1' ? '/local' : ''}`
    retainReaderBook(book)
    retainReaderBook(`/${gid}/${token}`)
    return () => { releaseReaderBook(book); releaseReaderBook(`/${gid}/${token}`) }
  }, [gid, token, router.query.local])

  const { data, loadError, retry } = useComicData(`/${gid}/${token}`, {
    onlyInitData: true,
  })

  if (!data || data.total === 0) {
    return (
      <Box sx={{ position: 'relative', height: '100%', bgcolor: 'background.default' }}>
        <IconButton aria-label="返回" onClick={() => router.back()} sx={theme => ({
          ...bubbleButton(theme), position: 'fixed', zIndex: 2,
          top: 'calc(env(safe-area-inset-top, 0px) + 10px)',
          left: 'max(12px, env(safe-area-inset-left, 0px))',
        })}><Back /></IconButton>
        {loadError ? (
          <Alert
            severity="warning"
            action={<Button onClick={retry}>重试</Button>}
          >
            {loadError}
          </Alert>
        ) : (
          <Loading />
        )}
      </Box>
    )
  }

  return (
    <>
      <style jsx global>{`
        * {
          user-select: none;
        }
      `}</style>
      <ComicHorizontalList
        comicUrl={`/${gid}/${token}`}
        defaultCurrent={current}
      />
    </>
  )
}

export default Read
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
