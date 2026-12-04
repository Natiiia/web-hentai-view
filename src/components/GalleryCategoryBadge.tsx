import categories from '../../shared/gallery-categories.json'
import { useTheme } from '@mui/material/styles'
import React, { memo } from 'react'

export const GALLERY_CATEGORIES = categories

export function textColor(background: string) {
  const rgb = background
    .slice(1)
    .match(/.{2}/g)!
    .map((hex) => {
      const channel = parseInt(hex, 16) / 255
      return channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4
    })
  const luminance = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
  return (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05)
    ? '#111'
    : '#fff'
}
const palette = new Map(
  categories.map(
    (category) =>
      [
        category.id,
        { background: category.color, color: textColor(category.color) },
      ] as const
  )
)

export const categoryTones: Record<string, [string, string]> = {
  Doujinshi: ['#CE817C', '#70423F'], Manga: ['#CB936C', '#704A2E'],
  'Artist CG': ['#BD9854', '#665025'], 'Game CG': ['#78A588', '#365E42'],
  Western: ['#E0AD53', '#665025'], 'Non-H': ['#70BCC4', '#2F646A'],
  'Image Set': ['#7098BF', '#355C82'], Cosplay: ['#A08BB8', '#5F4878'],
  'Asian Porn': ['#CE817C', '#70423F'], Local: ['#65A5AB', '#32656B'],
  Misc: ['#999999', '#505050'],
}
export const GalleryBadge = memo(
  ({
    label,
    background,
    color,
  }: {
    label: string
    background: string
    color: string
  }) => {
    const theme = useTheme()
    const tone = !theme.monochrome ? categoryTones[label] : undefined
    return <span
      data-ui-tone="badge"
      style={{
        background: tone ? tone[0] + '33' : background,
        color: tone ? tone[1] : color,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
        flexShrink: 0,
        borderRadius: 8,
        padding: '0 6px',
        height: 16,
        lineHeight: '16px',
        fontSize: 11,
        fontWeight: 500,
        whiteSpace: 'nowrap',
        textAlign: 'center',
        verticalAlign: 'middle',
      }}
    >
      {label}
    </span>
  }
)
GalleryBadge.displayName = 'GalleryBadge'

const GalleryCategoryBadge = memo(({ category }: { category: string }) => {
  const name = String(category || 'Misc').replace(/_/g, ' ')
  const colors = palette.get(name) || palette.get('Misc')!
  return <GalleryBadge label={name} {...colors} />
})
GalleryCategoryBadge.displayName = 'GalleryCategoryBadge'
export default GalleryCategoryBadge
