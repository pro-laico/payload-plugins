import type { Block, CollectionConfig, Field, GlobalConfig } from 'payload'

/** One reference from a collection/global (`from`) to another (`to`), via the field path `via`. */
export interface ReferenceEdge {
  from: string
  to: string
  via: string
  kind: 'relationship' | 'upload' | 'join' | 'richText'
  polymorphic?: boolean
  on?: string
}

/** Every collection and global in the config and the references between them. */
export interface ReferenceGraph {
  collections: string[]
  globals: string[]
  edges: ReferenceEdge[]
}

export type GraphSource = {
  collections?: CollectionConfig[] | { slug: string; fields: Field[] }[]
  globals?: GlobalConfig[] | { slug: string; fields: Field[] }[]
  blocks?: Block[]
}
