/**
 * Names the largest timeout duration the package accepts, `2_147_483_647` milliseconds.
 *
 * @example
 * ```ts
 * createTimeout({ ms: MAX_TIMEOUT_MS })
 * ```
 */
export const MAX_TIMEOUT_MS = 2_147_483_647

/**
 * Holds the registry-global key used to recognize `TimeoutError` values across package copies.
 *
 * @remarks
 * The descriptor stores the branded error itself. Recognition compares that identity, so a
 * transparent proxy cannot forward its target's brand as its own. The key is a recognition
 * marker, not proof of origin.
 *
 * @example
 * ```ts
 * TIMEOUT_ERROR_BRAND === Symbol.for('@orkestrel/timeout.TimeoutError') // true
 * ```
 */
export const TIMEOUT_ERROR_BRAND = Symbol.for('@orkestrel/timeout.TimeoutError')
