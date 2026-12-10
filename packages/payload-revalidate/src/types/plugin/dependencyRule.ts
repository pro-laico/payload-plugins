/** A manual bust for a dependency the plugin can't see, such as FAQ text an app-level build step
 * copied into service pages.
 *
 * When a doc in the `on` collection is written, the rule busts every tag in `bust`. With
 * `whenFields`, it only fires when one of those fields changed, or on a membership event (create,
 * publish, unpublish, trash, restore). Deletes always fire it. Draft-only saves never do.
 *
 * @example
 * // when a FAQ's question or answer changes, bust everything tagged 'services'
 * { on: 'faqs', bust: ['services'], whenFields: ['question', 'answer'] }
 */
export interface DependencyRule {
  /** Collection slug whose writes trigger the rule. Globals are not supported. */
  on: string
  /** Tags to bust. They are used exactly as written: `options.prefix` is not added. Attach the
   * same tags to the affected reads with the finder's `tags` option. */
  bust: string[]
  /** Only fire when one of these fields changed. Dotted paths work. Membership events and deletes
   * still fire the rule. Omit to fire on every published write. */
  whenFields?: string[]
}
