import type { TimeoutCode, TimeoutErrorContext, TimeoutErrorOptions } from './types.js'
import { holds, INTRINSICS, isFunction, isNumber, isObject, isString } from '@orkestrel/contract'
import { TIMEOUT_ERROR_BRAND } from './constants.js'

/**
 * Reports a deadline that elapsed — the abort reason of a timeout's own `signal`, carrying a
 * machine-readable `code` and the timeout's `id` and `ms` readings.
 *
 * @remarks
 * A `Timeout` aborts its signal with a fresh instance on each expiry, under the fixed message
 * `timeout reached its deadline` and the code `'expire'`; a parent abort clears the timeout
 * without aborting, so it never produces this error. The constructor freezes a copy of `context`,
 * forwards a defined `cause` to the native `Error`, and stamps {@link TIMEOUT_ERROR_BRAND} with the
 * error itself, which {@link isTimeoutError} reads to recognize an error built by another copy of
 * this package.
 *
 * @example Trace an expiry
 * ```ts
 * import { createTimeout, isTimeoutError } from '@orkestrel/timeout'
 *
 * const timeout = createTimeout({ id: 'request', ms: 0 })
 * timeout.start()
 * await new Promise((resolve) => timeout.signal.addEventListener('abort', resolve, { once: true }))
 * const reason = timeout.signal.reason
 * if (isTimeoutError(reason)) reason.context // { id: 'request', ms: 0 }
 * ```
 */
export class TimeoutError extends Error {
	override readonly name = 'TimeoutError'
	/** Names the machine-readable condition: `'expire'`, the deadline elapsed. */
	readonly code: TimeoutCode
	/** Holds the expired timeout's readings. */
	readonly context: TimeoutErrorContext

	/**
	 * Creates a deadline error.
	 *
	 * @param message - Human-readable failure description
	 * @param options - Machine-readable code, the expired timeout's readings, and an optional cause
	 */
	constructor(message: string, options: TimeoutErrorOptions) {
		const cause = options.cause
		super(message, cause === undefined ? undefined : { cause })
		INTRINSICS.define(this, TIMEOUT_ERROR_BRAND, { value: this })
		this.code = options.code
		this.context = Object.freeze({ id: options.context.id, ms: options.context.ms })
	}
}

/**
 * Checks whether an unknown value is a {@link TimeoutError} built by any copy of this package, so
 * an abort reason can be read as a timeout's expiry.
 *
 * @remarks
 * Recognition requires the native `Error` base, a prototype other than `Error.prototype`, an own
 * {@link TIMEOUT_ERROR_BRAND} descriptor whose value is the error itself, the code `'expire'`, and
 * a `context` holding a string `id` and a number `ms`. The registry-global key makes recognition
 * work across duplicate installations and across the ESM and CommonJS entries. A transparent
 * proxy is refused because its forwarded descriptor stores the target, and an unbranded `Error`
 * carrying `code: 'expire'` or a native `DOMException` named `TimeoutError` stays outside the
 * type. Subclass instances pass without reading `name`. Unreadable members or revoked input
 * return `false` instead of throwing.
 *
 * @param value - The value to test (typically a `signal.reason`)
 * @returns True if `value` is a `TimeoutError` from any copy of this package; false otherwise
 *
 * @example
 * ```ts
 * isTimeoutError(
 * 	new TimeoutError('timeout reached its deadline', {
 * 		code: 'expire',
 * 		context: { id: 'request', ms: 5_000 },
 * 	}),
 * ) // true
 * isTimeoutError(new DOMException('aborted', 'AbortError')) // false
 * ```
 */
export function isTimeoutError(value: unknown): value is TimeoutError {
	if (!isObject(value)) return false
	return holds(() => {
		if (!(value instanceof INTRINSICS.error)) return false
		if (INTRINSICS.prototype(value) === INTRINSICS.error.prototype) return false
		if (INTRINSICS.describe(value, TIMEOUT_ERROR_BRAND)?.value !== value) return false
		if (INTRINSICS.reflect.read(value, 'code') !== 'expire') return false
		const context: unknown = INTRINSICS.reflect.read(value, 'context')
		return (
			(isObject(context) || isFunction(context)) &&
			isString(INTRINSICS.reflect.read(context, 'id')) &&
			isNumber(INTRINSICS.reflect.read(context, 'ms'))
		)
	})
}
