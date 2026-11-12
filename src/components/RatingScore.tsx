import React from 'react'
import { ratingColor } from '@/utils/rating'
export default function RatingScore({
  value,
  digits = 2,
}: {
  value: string | number | null | undefined
  digits?: number
}) {
  const number = value == null || value === '' ? NaN : Number(value)
  return (
    <span
      data-ui-tone="rating"
      aria-label={`评分 ${Number.isFinite(number) ? number : '暂无'}`}
      style={{
        color: Number.isFinite(number) ? ratingColor(number) : undefined,
        fontWeight: 700,
      }}
    >
      {Number.isFinite(number) ? number.toFixed(digits) : '—'}
    </span>
  )
}
