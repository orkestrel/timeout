import { isTimeoutError, TIMEOUT_ERROR_BRAND, TimeoutError } from '@src/core'
import { isFunction, isRecord } from '@orkestrel/contract'
import { describe, expect, it } from 'vitest'

const MESSAGE = 'timeout reached its deadline'
const CONTEXT = Object.freeze({ id: 'request', ms: 5_000 })
// The query gives the same source file a second module instance, so its class is a distinct copy.
const SECOND_COPY = '../../../src/core/errors.ts?copy'

describe('TimeoutError', () => {
	it('carries the message, code, context, and name it was built with', () => {
		const error = new TimeoutError(MESSAGE, { code: 'expire', context: CONTEXT })

		expect(error).toBeInstanceOf(Error)
		expect(error.message).toBe(MESSAGE)
		expect(error.code).toBe('expire')
		expect(error.name).toBe('TimeoutError')
		expect(error.context).toStrictEqual(CONTEXT)
	})

	it('holds a frozen copy of the context it was given', () => {
		const context = { id: 'request', ms: 5_000 }
		const error = new TimeoutError(MESSAGE, { code: 'expire', context })

		expect(error.context).not.toBe(context)
		expect(Object.isFrozen(error.context)).toBe(true)
		expect(error.context).toStrictEqual(context)
	})

	it('forwards a defined cause and omits an absent one', () => {
		const cause = new Error('socket closed')
		const caused = new TimeoutError(MESSAGE, { code: 'expire', context: CONTEXT, cause })
		const plain = new TimeoutError(MESSAGE, { code: 'expire', context: CONTEXT })

		expect(caused.cause).toBe(cause)
		expect(Object.hasOwn(plain, 'cause')).toBe(false)
	})

	it('stamps a non-enumerable, non-writable brand holding the error itself', () => {
		const error = new TimeoutError(MESSAGE, { code: 'expire', context: CONTEXT })

		expect(Object.getOwnPropertyDescriptor(error, TIMEOUT_ERROR_BRAND)).toStrictEqual({
			value: error,
			writable: false,
			enumerable: false,
			configurable: false,
		})
	})
})

describe('isTimeoutError', () => {
	it('accepts a genuine error and a subclass instance', () => {
		class DeadlineError extends TimeoutError {}

		expect(isTimeoutError(new TimeoutError(MESSAGE, { code: 'expire', context: CONTEXT }))).toBe(
			true,
		)
		expect(isTimeoutError(new DeadlineError(MESSAGE, { code: 'expire', context: CONTEXT }))).toBe(
			true,
		)
	})

	it('accepts an error built by a second source copy in both directions', async () => {
		const copy: unknown = await import(SECOND_COPY)
		if (!isRecord(copy) || !isFunction(copy.TimeoutError) || !isFunction(copy.isTimeoutError)) {
			throw new Error('Expected the second copy to export TimeoutError and isTimeoutError')
		}
		const foreign: unknown = Reflect.construct(copy.TimeoutError, [
			MESSAGE,
			{ code: 'expire', context: CONTEXT },
		])
		const local = new TimeoutError(MESSAGE, { code: 'expire', context: CONTEXT })

		expect(copy.TimeoutError).not.toBe(TimeoutError)
		expect(foreign instanceof TimeoutError).toBe(false)
		expect(isTimeoutError(foreign)).toBe(true)
		expect(Reflect.apply(copy.isTimeoutError, undefined, [local])).toBe(true)
	})

	it('refuses a plain Error, a plain object coded expire, and undefined', () => {
		expect(isTimeoutError(new Error(MESSAGE))).toBe(false)
		expect(isTimeoutError({ code: 'expire', context: CONTEXT })).toBe(false)
		expect(isTimeoutError(undefined)).toBe(false)
	})

	it('refuses an unbranded Error carrying the code and context', () => {
		const lookalike = Object.assign(new Error(MESSAGE), { code: 'expire', context: CONTEXT })

		expect(isTimeoutError(lookalike)).toBe(false)
		expect(isTimeoutError(new DOMException('aborted', 'TimeoutError'))).toBe(false)
	})

	it('refuses a transparent proxy and a plain object branded with itself', () => {
		const error = new TimeoutError(MESSAGE, { code: 'expire', context: CONTEXT })
		const plain = { code: 'expire', context: CONTEXT }
		Object.defineProperty(plain, TIMEOUT_ERROR_BRAND, { value: plain })

		expect(isTimeoutError(new Proxy(error, {}))).toBe(false)
		expect(isTimeoutError(plain)).toBe(false)
	})

	it('refuses a branded error recoded or carrying a malformed context', () => {
		const recoded = new TimeoutError(MESSAGE, { code: 'expire', context: CONTEXT })
		const reshaped = new TimeoutError(MESSAGE, { code: 'expire', context: CONTEXT })
		Object.defineProperty(recoded, 'code', { value: 'exhaust' })
		Object.defineProperty(reshaped, 'context', { value: { id: 'request', ms: '5000' } })

		expect(isTimeoutError(recoded)).toBe(false)
		expect(isTimeoutError(reshaped)).toBe(false)
	})

	it('returns false for a revoked proxy and a throwing getter without throwing', () => {
		const revocable = Proxy.revocable(
			new TimeoutError(MESSAGE, { code: 'expire', context: CONTEXT }),
			{},
		)
		revocable.revoke()
		const unreadable = new TimeoutError(MESSAGE, { code: 'expire', context: CONTEXT })
		Object.defineProperty(unreadable, 'code', {
			get() {
				throw new Error('unreadable code')
			},
		})

		expect(isTimeoutError(revocable.proxy)).toBe(false)
		expect(isTimeoutError(unreadable)).toBe(false)
	})
})
