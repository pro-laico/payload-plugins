import { type ImageProps, ResponsiveImage } from '@pro-laico/payload-images/components/image'
import { imageFor } from '@/lib/imageFor'

/**
 * The project's image component — pass an id + the declared render ({@link ImageProps}, exported
 * by payload-images). `imageFor` (src/lib/imageFor.ts, the app's seeded getter) declares that
 * render on the read and the doc comes back render-ready: `src`/`srcset` built for exactly that
 * render, `placeholder` a finished focal-cropped one. `<ResponsiveImage>` just paints it.
 */
export async function Image({ id, image, blur, ...rest }: ImageProps) {
  const doc = await imageFor(id, { image, blur }).fetch()
  return doc ? <ResponsiveImage {...doc} {...rest} /> : null
}
