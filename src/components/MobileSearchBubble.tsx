import { useSplitBrowse } from '@/context/SplitBrowse'
import React, { useEffect, useRef, useState } from 'react'
import { Box, IconButton, InputBase } from '@mui/material'
import { Search as SearchRounded } from '@/components/StrokeIcons'
import { Close as CloseRounded } from '@/components/StrokeIcons'
import { useRouter } from 'next/router'
import useSearchHistory from '@/hooks/useSearchHistory'
import BubbleReveal from './BubbleReveal'
import { glassSurface, BUBBLE_SIZE, BUBBLE_RADIUS } from './mobileGlass'
export default function MobileSearchBubble({ chinese }: { chinese?: boolean }) {
  const split = useSplitBrowse()
  const router = useRouter()
  const history = useSearchHistory()
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState(
    typeof router.query.f_search === 'string' ? router.query.f_search : ''
  )
  useEffect(() => {
    setQuery(
      typeof router.query.f_search === 'string' ? router.query.f_search : ''
    )
  }, [router.pathname, router.query.f_search])
  const search = async () => {
    const text = query.trim()
    if (!text) {
      void router.replace({ pathname: '/search', query: { chinese: (chinese ?? router.query.chinese !== '0') ? '1' : '0' } }, undefined, { shallow: router.pathname === '/search', scroll: false })
      return
    }
    try {
      await history.add(text)
    } catch (_) {}
    const gallery = text.match(
      /^https?:\/\/(?:e-hentai|exhentai)\.org\/g\/(\d+)\/([a-z0-9]+)/i
    )
    if (gallery) {
      if (split) split.open({ gid: gallery[1], token: gallery[2], title: text })
      else void router.push('/[gid]/[token]', `/${gallery[1]}/${gallery[2]}`)
    }
    else
      void router.replace({
        pathname: '/result',
        query: {
          f_search: text,
          chinese: chinese ?? router.query.chinese !== '0' ? '1' : '0',
        },
      }, undefined, { shallow: router.pathname === '/result', scroll: false })
  }
  return (
    <BubbleReveal>
      <Box
        data-bubble-secondary
        component="form"
        onSubmit={(event: React.FormEvent<HTMLFormElement>) => {
          event.preventDefault()
          void search()
        }}
        sx={(theme) => ({
          ...glassSurface(theme),
          flex: '1 1 auto',
          maxWidth: 420,
          minWidth: 0,
          height: BUBBLE_SIZE,
          boxSizing: 'border-box',
          borderRadius: BUBBLE_RADIUS,
          display: 'flex',
          alignItems: 'center',
          px: '2px',
          pointerEvents: 'auto',
          '&:focus-within': { borderColor: 'primary.light' },
        })}
      >
        <InputBase
          inputRef={input}
          placeholder="搜索"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') input.current?.blur()
          }}
          inputProps={{
            maxLength: 2000,
            autoCorrect: 'off',
            autoCapitalize: 'off',
            spellCheck: false,
            'aria-label': '检索关键词',
          }}
          sx={{
            flex: 1,
            minWidth: 0,
            pl: '12px',
            fontSize: 16,
            fontWeight: 500,
            letterSpacing: '0.005em',
          }}
        />
        {query && (
          <IconButton
            aria-label="清空搜索"
            onClick={() => {
              setQuery('')
              input.current?.focus()
            }}
            sx={{ width: 28, height: 40, '& svg': { fontSize: 16 } }}
          >
            <CloseRounded />
          </IconButton>
        )}
        <IconButton
          type="submit"
          aria-label="执行检索"
          sx={{ width: 40, height: 40, '& svg': { fontSize: 22 } }}
        >
          <SearchRounded />
        </IconButton>
      </Box>
    </BubbleReveal>
  )
}
