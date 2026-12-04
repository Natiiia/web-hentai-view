import React, { useEffect, useLayoutEffect, useRef } from 'react'
import { AppProps } from 'next/app'
import { useRouter, NextRouter } from 'next/router'
import { RouterContext } from 'next/dist/shared/lib/router-context'
import { PageActivity } from '@/context/PageActivity'

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect
type Page = { key: string; Component: AppProps['Component']; pageProps: AppProps['pageProps']; router: NextRouter; x: number; y: number; focus: HTMLElement | null; returnTo?: string }

// Keep the current browsing chain only. A main-menu navigation releases it.
export default function ReaderPageStack({ Component, pageProps }: Pick<AppProps, 'Component' | 'pageProps'>) {
  const router = useRouter()
  const reading = router.pathname === '/[gid]/[token]/read'
  const detail = router.pathname === '/[gid]/[token]'
  // Detail query changes (comments/info) must not replace the detail instance.
  const key = detail || reading
    ? `${router.pathname}:${router.query.gid}:${router.query.token}`
    : ['/search', '/result'].includes(router.pathname)
    ? `${router.locale || ''}:/search`
    : ['/tags', '/tagresult'].includes(router.pathname)
    ? `${router.locale || ''}:${router.pathname}`
    : router.asPath
  const pages = useRef<Page[]>([])
  const previousKey = useRef(key)
  const returning = useRef(false)
  let index = pages.current.findIndex(page => page.key === key)
  if (index >= 0) pages.current = pages.current.slice(0, index + 1)
  else {
    if (!detail && !reading) pages.current = []
    const parent = pages.current[pages.current.length - 1]
    pages.current.push({ key, Component, pageProps, router, x: 0, y: 0, focus: null, returnTo: parent?.router.asPath })
    index = pages.current.length - 1
  }
  const active = pages.current[index]
  const back = () => {
    if (pages.current[pages.current.length - 1]?.key !== key || returning.current) return
    returning.current = true
    // Use browser history for the same destination as Safari's back gesture.
    // The retained page stack preserves instances; it does not define navigation history.
    if (window.history.length > 1) {
      window.history.back()
      return
    }
    // Use a fallback destination when browser history has no previous entry.
    if (detail && router.query.showPage) {
      const { showPage, ...query } = router.query
      void router.replace({ pathname: router.pathname, query }, undefined, { shallow: true, scroll: false })
        .finally(() => { returning.current = false })
      return
    }
    const destination = active.returnTo || (reading
      ? (router.query.local === '1' ? '/downloads' : `/${router.query.gid}/${router.query.token}`)
      : '/')
    void router.replace(destination, undefined, { scroll: false })
      .finally(() => { returning.current = false })
  }

  active.Component = Component
  active.pageProps = pageProps
  active.router = { ...router, query: { ...router.query }, back }

  useEffect(() => {
    const remember = () => {
      const page = pages.current[pages.current.length - 1]
      page.x = window.scrollX
      page.y = window.scrollY
      page.focus = document.activeElement as HTMLElement
    }
    const unlock = () => { returning.current = false }
    router.events.on('routeChangeStart', remember)
    router.events.on('routeChangeComplete', unlock)
    router.events.on('routeChangeError', unlock)
    window.addEventListener('pageshow', unlock)
    return () => {
      router.events.off('routeChangeStart', remember)
      router.events.off('routeChangeComplete', unlock)
      router.events.off('routeChangeError', unlock)
      window.removeEventListener('pageshow', unlock)
    }
  }, [router.events])

  useBrowserLayoutEffect(() => {
    if (previousKey.current === key) return
    previousKey.current = key
    // Restore after Next's route scroll, without remounting the retained page.
    const restore = () => {
      window.scrollTo(active.x, active.y)
      active.focus?.focus({ preventScroll: true })
    }
    restore()
    const frame = requestAnimationFrame(restore)
    return () => cancelAnimationFrame(frame)
  }, [key])
  useBrowserLayoutEffect(() => {
    if (!reading) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [reading])

  return <>{pages.current.map((page, position) => {
    const visible = position === pages.current.length - 1
    const PageComponent = page.Component
    return <PageActivity.Provider value={visible} key={page.key}>
      <div ref={node => { if (node) { if (visible) node.removeAttribute('inert'); else node.setAttribute('inert', '') } }}
        aria-hidden={!visible || undefined}
        style={!visible ? { display: 'none' } : reading ? { position: 'fixed', inset: 0, zIndex: 1500, overflow: 'hidden' } : undefined}
        onKeyDown={event => { if (visible && (detail || reading) && event.key === 'Escape') back() }}>
        <RouterContext.Provider value={page.router}><PageComponent {...page.pageProps} /></RouterContext.Provider>
      </div>
    </PageActivity.Provider>
  })}</>
}
