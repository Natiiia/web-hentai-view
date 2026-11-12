import { setting } from '@/apis'
import Layout from '@/components/Layout'
import { Box, Button, Typography } from '@mui/material'
import { EHENTAI_SETTINGS } from '../../shared/ehentaiLinks'
import { NextPage } from 'next'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import React, { useEffect } from 'react'

const EHConfig: NextPage = () => {
  const [t] = useTranslation()
  useEffect(() => {
    setting()
    return () => {
      setting()
    }
  }, [])
  return (
    <Layout title={t('EH.EhentaiSetting')}>
      <Box sx={{ p: 3 }}>
        <Typography color="textSecondary" sx={{ mb: 2 }}>
          此项需要在 E-Hentai 网站中设置，请在浏览器中登录对应账号。NAS 保存的
          Cookies 不会自动传到外站。
        </Typography>
        <Button
          component="a"
          href={EHENTAI_SETTINGS}
          target="_blank"
          rel="noopener noreferrer"
          variant="contained"
        >
          在 E-Hentai 中打开
        </Button>
      </Box>
    </Layout>
  )
}

export default EHConfig
export async function getStaticProps({ locale }: { locale: string }) {
  return {
    props: {
      ...(await serverSideTranslations(locale)),
    },
  }
}
