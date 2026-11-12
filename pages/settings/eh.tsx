import Layout from '@/components/Layout'
import { useIsmobile } from '@/theme'
import {
  IconButton,
  List,
  ListItem,
  ListItemIcon,
  ListItemSecondaryAction,
  ListItemText,
  ListSubheader,
} from '@mui/material'
import { ArrowRight as ArrowRightIcon } from '@/components/StrokeIcons'
import { Label as LabelIcon } from '@/components/StrokeIcons'
import { Settings as SettingsIcon } from '@/components/StrokeIcons'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import React, { useEffect, useRef } from 'react'
import { setting } from '@/apis'
import { EHENTAI_SETTINGS, EHENTAI_TAGS } from '../../shared/ehentaiLinks'

const EHSetting = () => {
  const matches = useIsmobile()
  const [t] = useTranslation()
  const externalOpened = useRef(false)
  useEffect(() => {
    const synchronize = () => {
      if (!externalOpened.current) return
      externalOpened.current = false
      void setting().catch(() => {})
    }
    window.addEventListener('focus', synchronize)
    return () => window.removeEventListener('focus', synchronize)
  }, [])
  const markExternal = () => {
    externalOpened.current = true
  }
  return (
    <Layout title="EH" noContainer={Boolean(matches)}>
      <List>
        <ListSubheader>{t('EH.Setting')}</ListSubheader>
        <ListItem
          button
          component="a"
          href={EHENTAI_SETTINGS}
          target="_blank"
          rel="noopener noreferrer"
          onClick={markExternal}
        >
          <ListItemIcon>
            <SettingsIcon />
          </ListItemIcon>
          <ListItemText primary={t('EH.EhentaiSetting')} />
          <ListItemSecondaryAction>
            <IconButton
              component="a"
              href={EHENTAI_SETTINGS}
              target="_blank"
              rel="noopener noreferrer"
              onClick={markExternal}
              size="large"
            >
              <ArrowRightIcon />
            </IconButton>
          </ListItemSecondaryAction>
        </ListItem>
        <ListItem
          button
          component="a"
          href={EHENTAI_TAGS}
          target="_blank"
          rel="noopener noreferrer"
          onClick={markExternal}
        >
          <ListItemIcon>
            <LabelIcon />
          </ListItemIcon>
          <ListItemText primary={t('EH.EhentaiTags')} />
          <ListItemSecondaryAction>
            <IconButton
              component="a"
              href={EHENTAI_TAGS}
              target="_blank"
              rel="noopener noreferrer"
              onClick={markExternal}
              size="large"
            >
              <ArrowRightIcon />
            </IconButton>
          </ListItemSecondaryAction>
        </ListItem>
      </List>
    </Layout>
  )
}

export default EHSetting
export async function getStaticProps({ locale }: { locale: string }) {
  return {
    props: {
      ...(await serverSideTranslations(locale)),
    },
  }
}
