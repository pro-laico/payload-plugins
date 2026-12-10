import type { DefaultCellComponentProps } from 'payload'

/** List-view animated-gif thumbnail cell, used when `collections.muxVideo.options.thumbnail` is `'gif'` (the default). Wired through the import map. */
export const MuxVideoGifCell = ({ rowData }: DefaultCellComponentProps) => {
  const playbackOption = rowData?.playbackOptions?.[0]
  if (!playbackOption) return <>Preview not available.</>

  // biome-ignore lint/performance/noImgElement: admin list-view thumbnail (Mux image URL), not a Next page
  return <img style={{ width: 80, height: 80, objectFit: 'cover' }} loading="lazy" alt={rowData?.title} src={playbackOption.gifUrl} />
}

export default MuxVideoGifCell
