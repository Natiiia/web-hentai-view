// Shared 0–5 red → amber → green scale used by gallery ratings.
export function ratingColor(rating: number) {
  const value = Math.max(0, Math.min(5, Number.isFinite(rating) ? rating : 0))
  const stops = [
    [198, 40, 40],
    [166, 112, 0],
    [27, 128, 64],
  ]
  const segment = value <= 2.5 ? 0 : 1
  const fraction = (value - segment * 2.5) / 2.5
  return `rgb(${stops[segment]
    .map((channel, index) =>
      Math.round(channel + (stops[segment + 1][index] - channel) * fraction)
    )
    .join(',')})`
}
