/**
 * Represents the options `createTimeout` and the `Timeout` constructor accept.
 *
 * @remarks
 * `ms` is an integer from `0` through `2_147_483_647`, inclusive. `id`
 * defaults to a random UUID when omitted, and `signal` is an optional native
 * parent signal whose abort clears an armed timeout without aborting the
 * timeout's own signal.
 *
 * @example
 * ```ts
 * const options: TimeoutOptions = { id: 'request', ms: 5_000 }
 * ```
 */
export interface TimeoutOptions {
	/** Holds the trace label for the timeout; omission generates a random UUID. */
	readonly id?: string
	/** Holds the integer deadline in milliseconds, inclusive from `0` through `2_147_483_647`. */
	readonly ms: number
	/** Holds the native parent signal whose abort clears an armed timeout. */
	readonly signal?: AbortSignal
}

/**
 * Represents a controllable deadline exposing a native `AbortSignal` that aborts on expiry.
 *
 * @example
 * ```ts
 * const timeout: TimeoutInterface = createTimeout({ ms: 5_000 })
 * timeout.start()
 * timeout.clear()
 * ```
 */
export interface TimeoutInterface {
	/** Holds the trace label supplied at construction or generated as a random UUID. */
	readonly id: string
	/** Holds the validated integer deadline in milliseconds. */
	readonly ms: number
	/**
	 * Holds the native signal that aborts once when the current deadline
	 * expires, with a `TimeoutError` reason coded `'expire'` holding `{ id, ms }`.
	 * A `start()` or `clear()` call after an expiry installs a fresh signal, so a
	 * caller holding an earlier reference keeps the aborted one.
	 */
	readonly signal: AbortSignal
	/** Reports whether the owned signal has aborted, derived directly from that signal. */
	readonly expired: boolean
	/**
	 * Arms or re-arms the deadline for `ms`, installing a fresh `signal` when the
	 * current one has already aborted.
	 *
	 * @remarks
	 * Returns without arming when the parent `signal` supplied at construction
	 * has already aborted, so a handle whose parent aborted never expires again
	 * and its `signal` never fires.
	 *
	 * @returns Nothing
	 */
	start(): void
	/**
	 * Cancels an armed deadline without aborting its `signal`, and resets expiry by
	 * installing a fresh signal when the current one has already aborted.
	 *
	 * @remarks
	 * A signal that never fired keeps its identity.
	 *
	 * @returns Nothing
	 */
	clear(): void
}

/**
 * Represents the machine-readable condition a `TimeoutError` reports: `'expire'`, the deadline elapsed.
 *
 * @example
 * ```ts
 * const code: TimeoutCode = 'expire'
 * ```
 */
export type TimeoutCode = 'expire'

/**
 * Represents the readings a `TimeoutError` carries: the expired timeout's trace `id` and its
 * deadline `ms`.
 *
 * @example
 * ```ts
 * const context: TimeoutErrorContext = { id: 'request', ms: 5_000 }
 * ```
 */
export interface TimeoutErrorContext {
	/** Holds the expired timeout's trace label. */
	readonly id: string
	/** Holds the deadline in milliseconds that elapsed. */
	readonly ms: number
}

/**
 * Represents the construction options for a `TimeoutError`.
 *
 * @remarks
 * `code` names the condition, `context` holds the expired timeout's readings, and `cause` is an
 * optional underlying failure forwarded to the native `Error` `cause`.
 *
 * @example
 * ```ts
 * const options: TimeoutErrorOptions = { code: 'expire', context: { id: 'request', ms: 5_000 } }
 * ```
 */
export interface TimeoutErrorOptions {
	/** Holds the machine-readable condition. */
	readonly code: TimeoutCode
	/** Holds the expired timeout's readings. */
	readonly context: TimeoutErrorContext
	/** Holds the optional underlying failure. */
	readonly cause?: unknown
}
