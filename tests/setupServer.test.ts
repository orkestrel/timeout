import { describe, expect, it } from 'vitest'
import {
	applyTimeoutEvent,
	arrangeTimeoutContext,
	buildTimeoutNegativeControls,
	buildTimeoutScenarios,
	collectTimeoutCases,
	createTimeoutScenarioContext,
	observeTimeoutCase,
	probeTimeoutState,
	readTimeoutMatrix,
	resolveTimeoutMatrixDirectory,
	TIMEOUT_CASE_SPECS,
	TIMEOUT_MATRIX_EVENTS,
	TIMEOUT_MATRIX_GUARDS,
	TIMEOUT_MATRIX_INITIAL,
	TIMEOUT_MATRIX_SPOKEN,
	TIMEOUT_MATRIX_STATES,
	TIMEOUT_MATRIX_TERMINAL,
} from './setupServer.js'

describe('timeout setupServer matrix helpers', () => {
	it('resolves the matrices directory and reads the timeout matrix', () => {
		const directory = resolveTimeoutMatrixDirectory()
		const matrix = readTimeoutMatrix()

		expect(directory.replaceAll('\\', '/')).toContain('tests/fixtures/matrices')
		expect(matrix.scope).toBe('timeout')
		expect(matrix.rows).toHaveLength(21)
		expect(matrix.findings).toEqual([])
	})

	it('exports complete transition catalogs, guards, and spoken rules', () => {
		expect(TIMEOUT_MATRIX_STATES).toEqual(['idle', 'armed', 'expired', 'parent-aborted'])
		expect(TIMEOUT_MATRIX_EVENTS).toEqual(['start', 'clear', 'expire', 'parentAbort'])
		expect(TIMEOUT_MATRIX_INITIAL).toEqual(['idle'])
		expect(TIMEOUT_MATRIX_TERMINAL).toEqual(['parent-aborted'])
		expect(TIMEOUT_MATRIX_GUARDS).toHaveLength(4)
		expect(TIMEOUT_MATRIX_SPOKEN.length).toBeGreaterThan(0)
	})

	it('arranges, applies events, and probes real Timeout states', async () => {
		const context = await arrangeTimeoutContext('idle', false, false)
		expect(await probeTimeoutState(context)).toBe('idle')

		const armed = await arrangeTimeoutContext('armed', false, false)
		await applyTimeoutEvent(armed, 'clear')
		expect(await probeTimeoutState(armed)).toBe('idle')

		const expiring = await arrangeTimeoutContext('armed', false, true)
		await applyTimeoutEvent(expiring, 'expire')
		expect(await probeTimeoutState(expiring)).toBe('expired')

		const aborted = await arrangeTimeoutContext('armed', false, false)
		await applyTimeoutEvent(aborted, 'parentAbort')
		expect(await probeTimeoutState(aborted)).toBe('parent-aborted')
	})

	it('observes a single case and collects the full case corpus', async () => {
		const first = TIMEOUT_CASE_SPECS[0]
		if (first === undefined) throw new Error('Expected at least one case spec')
		const single = await observeTimeoutCase(first)
		expect(single.observed).toEqual({ to: 'armed', expired: 'no', signal: 'kept' })

		const cases = await collectTimeoutCases()
		expect(cases).toHaveLength(TIMEOUT_CASE_SPECS.length)
	})

	it('builds sequential scenarios and matching contexts', async () => {
		const scenarios = buildTimeoutScenarios()
		expect(scenarios.length).toBeGreaterThan(0)
		const zeroScenario = scenarios.find((entry) => entry.transition.name.includes('zeroMs'))
		if (zeroScenario === undefined) throw new Error('Expected a zeroMs scenario')

		const context = createTimeoutScenarioContext(zeroScenario)
		expect(context.timeout.ms).toBe(0)
		await zeroScenario.arrange(context, zeroScenario.transition.from)
		await zeroScenario.act(context, zeroScenario.transition.event)
		await zeroScenario.assert(context, zeroScenario.transition.to)
	})

	it('builds planted negative-control matrices from the parsed matrix', () => {
		const matrix = readTimeoutMatrix()
		const controls = buildTimeoutNegativeControls(matrix)

		expect(controls.conflict.rows.length).toBe(matrix.rows.length + 1)
		expect(controls.missingTransition.rows.length).toBe(matrix.rows.length - 1)
		expect(controls.terminalExit.rows.length).toBe(matrix.rows.length)
		expect(controls.unreachable.rows.length).toBe(matrix.rows.length)
		expect(controls.ungroundedProse.rows.length).toBe(matrix.rows.length)
		expect(controls.droppedRow.rows.length).toBe(matrix.rows.length - 1)
	})
})
