import useInViewportWithDistance from '@/hooks/useInViewportWithDistance'
import { CardMedia, CardMediaProps } from '@mui/material'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import ProxyImg from './ProxyImg'
interface LoadMediaProps extends CardMediaProps<'img'> {
  objectFit?: React.CSSProperties["objectFit"]
  fullWidth?: boolean
  lazy?: boolean
}
const LoadMedia: React.FC<LoadMediaProps> = ({
  src,
  fullWidth,
  objectFit,
  lazy,
  onLoad,
  ...rest
}) => {
  const attempts = useRef(0)
  const retryTimer = useRef<ReturnType<typeof setTimeout>>()
  const clearRetry = useCallback(() => {
    if (retryTimer.current !== undefined) clearTimeout(retryTimer.current)
    retryTimer.current = undefined
  }, [])
  useEffect(() => {
    attempts.current = 0
    setWide(false)
    clearRetry()
    return clearRetry
  }, [src, clearRetry])
  const [href, setHref] = useState<string | undefined>(
    '/ehentaiview/static/transparent.png'
  )
  const [wide, setWide] = useState(false)
  const [inview, ref] = useInViewportWithDistance<HTMLImageElement>(600)
  const reload = useCallback(() => {
    if (!src || attempts.current > 5 || retryTimer.current !== undefined) return
    retryTimer.current = setTimeout(() => {
      retryTimer.current = undefined
      attempts.current++
      setHref(src + (src.includes('?') ? '&' : '?') + 'ts=' + Math.random())
    }, 500)
  }, [src])

  useEffect(() => {
    if (lazy) {
      inview && setHref(src)
    } else {
      setHref(src)
    }
  }, [inview, lazy, src])
  return (
    <CardMedia ref={ref} {...rest}>
      <ProxyImg
        onError={reload}
        style={{
          display: 'block',
          width: '100%',
          objectFit: objectFit || (wide ? 'contain' : undefined),
          userSelect: 'none',
        }}
        height={rest.height}
        onLoad={(e: React.SyntheticEvent<HTMLImageElement>) => {
          clearRetry()
          onLoad?.(e)
          setWide(e.currentTarget.naturalWidth > e.currentTarget.naturalHeight)
        }}
        src={href}
      />
    </CardMedia>
  )
}
export default LoadMedia
