import Layout from '@/components/Layout'
import { useIsmobile } from '@/theme'
import { Link, List, ListItem, ListItemText } from '@mui/material'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import React from 'react'

const About = () => {
  const matches = useIsmobile()
  const [t] = useTranslation()
  return (
    <Layout title={t('About')} noContainer={Boolean(matches)}>
      <List>
        <ListItem divider>
          <ListItemText
            primary="EhentaiView"
            secondary={t('About.EhentaiViewDesc')}
          />
        </ListItem>
        <ListItem divider>
          <ListItemText
            primary={t('About.Author')}
            secondary={process.env.AUTHOR_NAME}
            secondaryTypographyProps={{
              component: Link,
              href: process.env.AUTHOR_URL,
              target: '_blank',
              rel: 'noopener noreferrer',
            }}
          />
        </ListItem>
        <ListItem divider>
          <ListItemText
            primary={t('About.Source')}
            secondary={process.env.REPOSITORY_URL}
            secondaryTypographyProps={{
              component: Link,
              href: process.env.REPOSITORY_URL,
              target: '_blank',
              rel: 'noopener noreferrer',
            }}
          />
        </ListItem>
        <ListItem divider>
          <ListItemText
            primary={t('About.License')}
            secondary="MIT"
            secondaryTypographyProps={{
              component: Link,
              href: `${process.env.REPOSITORY_URL}/blob/HEAD/LICENSE`,
              target: '_blank',
              rel: 'noopener noreferrer',
            }}
          />
        </ListItem>
        <ListItem>
          <ListItemText
            primary={t('About.Version')}
            secondary={process.env.VERSION}
            secondaryTypographyProps={{
              component: Link,
              href: `${process.env.REPOSITORY_URL}/releases`,
              target: '_blank',
              rel: 'noopener noreferrer',
            }}
          />
        </ListItem>
      </List>
    </Layout>
  )
}

export default About
export async function getStaticProps({ locale }: { locale: string }) {
  return {
    props: {
      ...(await serverSideTranslations(locale)),
    },
  }
}
