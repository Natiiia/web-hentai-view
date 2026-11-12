import Layout from '@/components/Layout'
import GalleryList from '@/components/GalleryList'
import useFavoritesInfo from '@/hooks/useFavoritesInfo'
import { IconButton } from '@mui/material'
import FavoriteCategoryDrawer from '@/components/FavoriteCategoryDrawer'
import { List as ListIcon } from '@/components/StrokeIcons'
import { NextPage } from 'next'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import { useRouter } from 'next/router'
import React, { useState } from 'react'
const Favorites: NextPage = () => {
  const { data } = useFavoritesInfo()
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)
  const [keyboard, setKeyboard] = useState(false)
  const router = useRouter()
  const favcat = typeof router.query.favcat === 'string' ? router.query.favcat : 'all'
  const [t] = useTranslation()
  return (
    <Layout
      title={t('Favorites')}
      showAvatar
      showSearch
      tool={
        <>
          <IconButton
            aria-label="收藏分类"
            id="favorite-category-trigger"
            aria-haspopup="menu"
            aria-expanded={Boolean(anchorEl)}
            edge="end"
            color="inherit"
            onClick={(event) => {
              setKeyboard(event.detail === 0)
              setAnchorEl(event.currentTarget)
            }}
            size="large"
          >
            <ListIcon />
          </IconButton>
        </>
      }
    >
      <GalleryList key={favcat} mode="favorites" favcat={favcat} />
      {data && (
        <FavoriteCategoryDrawer
          anchorEl={anchorEl}
          keyboard={keyboard}
          onClose={() => setAnchorEl(null)}
          items={data}
          selectedIndex={favcat}
          onSelect={(item) =>
            void router.push('/favorites?favcat=' + item.index)
          }
        />
      )}
    </Layout>
  )
}

export default Favorites
export async function getStaticProps({ locale }: { locale: string }) {
  return {
    props: {
      ...(await serverSideTranslations(locale)),
    },
  }
}
