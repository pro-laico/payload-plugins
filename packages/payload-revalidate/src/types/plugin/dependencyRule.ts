/** A manual bust for data the field-walk can't see (e.g. content denormalized by a build step).
 * Fires when one of `whenFields` changed or on any membership event (create/delete/publish/
 * unpublish); deletes always fire it.
 *
 * @example
 * { on: 'faqs', bust: ['services'], whenFields: ['question', 'answer'] }
 */
export interface DependencyRule {
  /** Collection slug whose writes trigger the rule. */
  on: string
  /** Tags to bust, used verbatim (not prefixed). */
  bust: string[]
  /** Only fire when one of these fields changed (membership events and deletes still fire it). Omit
   * to fire on every write except draft-only saves. */
  whenFields?: string[]
}
