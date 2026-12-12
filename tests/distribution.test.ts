import { cpSync } from 'node:fs'
import { join } from 'node:path'
import {
	// These exports remain available to proofs emitted by earlier scaffold releases.
	buildDistributionCases,
	createDistributionSuite,
	readDistributionOutput,
	runDistributionNode,
	writeDistributionFile,
} from './setupDistribution.js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const RECOGNITION = `import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
const require = createRequire(import.meta.url)
const copies = [
	await import('@orkestrel/timeout'),
	require('@orkestrel/timeout'),
	await import(pathToFileURL(process.argv[2]).href),
]
const message = 'timeout reached its deadline'
const options = { code: 'expire', context: { id: 'request', ms: 5 } }
assert.equal(new Set(copies.map((entry) => entry.TimeoutError)).size, copies.length)
for (const owner of copies) {
	const error = new owner.TimeoutError(message, options)
	class Derived extends owner.TimeoutError {
		name = 'Derived'
	}
	const child = new Derived(message, options)
	const lookalike = Object.assign(new Error(message), options)
	const plain = { ...options }
	Object.defineProperty(plain, Symbol.for('@orkestrel/timeout.TimeoutError'), { value: plain })
	const timeout = owner.createTimeout({ id: 'request', ms: 0 })
	const expiry = new Promise((resolve) => {
		timeout.signal.addEventListener('abort', resolve, { once: true })
	})
	timeout.start()
	await expiry
	for (const reader of copies) {
		assert.equal(reader.isTimeoutError(error), true)
		assert.equal(reader.isTimeoutError(child), true)
		assert.equal(reader.isTimeoutError(timeout.signal.reason), true)
		assert.equal(reader.isTimeoutError(lookalike), false)
		assert.equal(reader.isTimeoutError(new Proxy(error, {})), false)
		assert.equal(reader.isTimeoutError(plain), false)
		assert.equal(reader.isTimeoutError(new Error(message)), false)
		assert.equal(reader.isTimeoutError(undefined), false)
	}
}
`

const DISTRIBUTION_SUITE = createDistributionSuite()

describe('installed package consumer', () => {
	const cases = buildDistributionCases(DISTRIBUTION_SUITE).map((row) => [row.label, row] as const)

	beforeAll(() => DISTRIBUTION_SUITE.start())

	afterAll(() => DISTRIBUTION_SUITE.destroy())

	it.for(cases)('proves the package %s', async ([, row], context) => {
		const observation = await row.observe(context)
		expect(observation.actual).toStrictEqual(observation.expected)
	})

	it('publishes no browser face this proof cannot drive [requires the registry]', (context) => {
		const faces = DISTRIBUTION_SUITE.read(context).entries.filter((entry) => entry.browsable)
		expect(faces.map((entry) => entry.subpath)).toStrictEqual([])
	})

	it('recognizes branded timeout errors across distinct installed copies [requires the registry]', (context) => {
		const stage = DISTRIBUTION_SUITE.read(context)
		const copy = join(stage.consumer, 'node_modules', '@orkestrel', 'timeout-copy')
		cpSync(stage.installed, copy, { recursive: true })
		const driver = join(stage.consumer, 'timeout-errors.mjs')
		writeDistributionFile(driver, RECOGNITION)
		const result = runDistributionNode(
			[driver, join(copy, 'dist/src/core/index.js')],
			stage.consumer,
		)
		expect(readDistributionOutput(result)).toBe('')
		expect(result.status).toBe(0)
	})
})
