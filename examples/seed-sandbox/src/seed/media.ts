import { defineSeed } from '@pro-laico/payload-seed'

export default defineSeed('media', ({ file, t }) => [
  { _key: 'serviceA', _file: file('service-a.jpg'), alt: t({ en: 'Consulting service', es: 'Servicio de consultoría' }) },
  { _key: 'serviceB', _file: file('service-b.jpg'), alt: 'Implementation service' },
  { _key: 'post', _file: file('post-cover.jpg'), alt: 'Blog post cover' },
  { _key: 'logo', _file: file('logo.jpg'), alt: 'Brand logo' },
])
