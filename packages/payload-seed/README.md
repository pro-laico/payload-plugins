# @pro-laico/payload-seed

Type-safe database seeding for [Payload CMS](https://payloadcms.com/) — write seed data in `seed.ts` files, reference other docs with typed tokens instead of raw ids, attach upload files inline, give localized fields one value per locale, and the plugin orders dependencies and creates everything. Run it again and only what changed is written: files that are already uploaded are skipped.

```bash
pnpm add @pro-laico/payload-seed
```

**Requires** Payload `^3` and React 19. **No framework requirement** — zero `next/` imports, no `next` peer; runs in any Payload app.

**[Documentation →](https://payload-plugins.prolaico.com/docs/plugins/payload-seed)**
