import type { CollectionConfig } from 'payload'

export const Posts: CollectionConfig = {
  slug: 'posts',
  admin: { useAsTitle: 'title' },
  access: { read: () => true },
  fields: [
    { name: 'title', type: 'text', required: true, localized: true },
    { name: 'slug', type: 'text', required: true, unique: true },
    { name: 'excerpt', type: 'textarea', localized: true },
    {
      // The rows are shared across locales; only `heading` is translated.
      name: 'sections',
      type: 'array',
      fields: [
        { name: 'anchor', type: 'text', required: true },
        { name: 'heading', type: 'text', localized: true },
      ],
    },
    { name: 'heroImage', type: 'upload', relationTo: 'media' },
    { name: 'relatedService', type: 'relationship', relationTo: 'services' },
  ],
}
