import ReaderPageStack from '@/components/ReaderPageStack'
import useIsIosStandalone from '@/hooks/useIsIosStandalone'
import { ReadingHistoryProvider } from '@/context/ReadingHistory'
import ViewerProfiles from '@/context/ViewerProfiles'
import ComicConfig from '@/widgets/comic/ComicConfig'
import { StyledEngineProvider } from '@mui/material'
import CssBaseline from '@mui/material/CssBaseline'
import { appWithTranslation } from 'next-i18next'
import translationConfig from '../next-i18next.config'
import { AppProps } from 'next/app'
import Head from 'next/head'
import { Router } from 'next/router'
import Script from 'next/script'
import NProgress from 'nprogress'
import 'nprogress/nprogress.css'
import React from 'react'
import ThemeProvider from 'src/theme'
import { SWRConfig } from 'swr'
import { GalleryFiltersProvider } from '@/context/GalleryFilters'

function MyApp(props: AppProps) {
  React.useEffect(() => {
    const start = (_url: string, { shallow }: { shallow: boolean }) => {
      if (!shallow) NProgress.start()
    }
    const done = (_url: string, { shallow }: { shallow: boolean }) => {
      if (!shallow) NProgress.done()
    }
    const failed = (
      _error: Error,
      url: string,
      options: { shallow: boolean }
    ) => done(url, options)
    Router.events.on('routeChangeStart', start)
    Router.events.on('routeChangeComplete', done)
    Router.events.on('routeChangeError', failed)
    return () => {
      Router.events.off('routeChangeStart', start)
      Router.events.off('routeChangeComplete', done)
      Router.events.off('routeChangeError', failed)
      NProgress.done()
    }
  }, [])

  const { Component, pageProps } = props
  const matches = useIsIosStandalone()
  React.useEffect(() => {
    // Remove the server-side injected CSS.
    const jssStyles = document.querySelector('#jss-server-side')
    if (jssStyles) {
      jssStyles.parentElement!.removeChild(jssStyles)
    }
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('/sw.js').then(
          function (registration) {
            console.log(
              'Service Worker registration successful with scope: ',
              registration.scope
            )
          },
          function (err) {
            console.log('Service Worker registration failed: ', err)
          }
        )
      })
    }
  }, [])

  return (
    <React.Fragment>
      <Head>
        <title>EhentaiView</title>
        <meta
          name="viewport"
          content="minimum-scale=1, initial-scale=1, width=device-width, viewport-fit=cover"
        />
      </Head>
      <Script
        async
        src="https://www.googletagmanager.com/gtag/js?id=UA-177345758-1"
      ></Script>
      <Script id="google-analytics">
        {`window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());

              gtag('config', 'UA-177345758-1');`}
      </Script>
      <SWRConfig value={{ errorRetryInterval: 1000, errorRetryCount: 1 }}>
        <StyledEngineProvider injectFirst>
          <ThemeProvider>
            <CssBaseline />
            <ViewerProfiles>
              <ReadingHistoryProvider>
                <ComicConfig>
                  <GalleryFiltersProvider>
                    <ReaderPageStack Component={Component} pageProps={pageProps} />
                  </GalleryFiltersProvider>
                </ComicConfig>
              </ReadingHistoryProvider>
            </ViewerProfiles>
            <style jsx global>
              {`
                a {
                  text-decoration: none;
                  color: unset;
                }
                body {
                  padding-bottom: ${matches
                    ? '30px'
                    : 'env(safe-area-inset-bottom)'};
                }
              `}
            </style>
          </ThemeProvider>
        </StyledEngineProvider>
      </SWRConfig>
    </React.Fragment>
  )
}

export default appWithTranslation(MyApp, translationConfig)
