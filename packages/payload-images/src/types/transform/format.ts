/** How a render fills its box — Sharp's resize `fit`. `cover` crops around the focal point. */
export type Fit = 'cover' | 'contain' | 'inside' | 'outside' | 'fill'
/** A requested output format; `'auto'` negotiates from the browser's `Accept` header. */
export type Format = 'auto' | 'avif' | 'webp' | 'jpeg' | 'png'
/** A concrete encoded format (`Format` without `'auto'`). */
export type OutputFormat = Exclude<Format, 'auto'>
