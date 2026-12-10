import type { EndpointAccess } from '../../_kit'

export type Family = string

export interface ExportFontsEndpointOptions {
  path: string
  /** `null` when the app opted the `fontSet` global out. */
  fontSetGlobalSlug: string | null
  fontOptimizedSlug: string
  families: Family[]
  /** Consumer gate for the endpoint; unset falls through to the `PAYLOAD_SECRET` bearer check. */
  access: EndpointAccess | undefined
}

export type FontSelection = Partial<Record<Family, TypefaceRef | TypefaceRef[]>>
export type TypefaceRef = { id?: string | number; title?: string | null } | string | number | null

export type ExportedFont = {
  filename: string
  extension: string
  mimeType: string | null
  data: string
  weight?: string | null
  style?: string | null
  obliqueAngle?: number | null
}
/** Response body of `GET /api/fonts/export`: each active family's served files, base64-encoded. */
export type ExportFontsResponse = {
  fonts: Partial<Record<Family, ExportedFont[]>>
  diagnostics?: Partial<Record<Family, ExportFamilyDiagnostics>>
}
/** Per-family detail in `ExportFontsResponse.diagnostics`, for explaining why a family came back empty. */
export type ExportFamilyDiagnostics = { selected: boolean; typeface?: string; optimizedFiles: number; readFailures: number }
