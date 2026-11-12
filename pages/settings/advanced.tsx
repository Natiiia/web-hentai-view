import Layout from '@/components/Layout'
import Language from '@/widgets/setting/Language'
import TagShow from '@/widgets/setting/TagShow'
import { useIsmobile } from '@/theme'
import { List } from '@mui/material'
import { NextPage } from 'next'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import React from 'react'
const Advanced: NextPage = () => {
  const [t] = useTranslation()
  const matches = useIsmobile()
  return (
    <Layout title={t('Advanced')} noContainer={Boolean(matches)}>
      <List>
        <Language />
        <TagShow />
      </List>
    </Layout>
  )
}

export default Advanced

export async function getStaticProps({ locale }: { locale: string }) {
  return {
    props: {
      ...(await serverSideTranslations(locale)),
    },
  }
}
