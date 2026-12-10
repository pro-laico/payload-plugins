/** One palette color, with text colors that read on top of it. */
export interface PaletteSwatch {
  /** The swatch color, as hex. */
  background: string
  /** Contrast-safe body-text color over `background`. */
  foreground: string
  /** Contrast-safe title color over `background`. */
  title: string
  /** Share of sampled pixels this color covers, `0`–`1`. */
  population: number
}

/** The image's `palette` field, extracted on upload. A swatch is `null` when nothing matches it. */
export interface ImagePalette {
  dominant: PaletteSwatch | null
  vibrant: PaletteSwatch | null
  darkVibrant: PaletteSwatch | null
  lightVibrant: PaletteSwatch | null
  muted: PaletteSwatch | null
  darkMuted: PaletteSwatch | null
  lightMuted: PaletteSwatch | null
}

export interface Candidate {
  r: number
  g: number
  b: number
  count: number
  s: number
  l: number
}
