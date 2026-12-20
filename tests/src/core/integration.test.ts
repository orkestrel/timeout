import {
	executeScenarios,
	filterMatrixDistinct,
	type MatrixCase,
	renderMatrixFindings,
	scanMatrix,
	scanMatrixCases,
	scanMatrixIdle,
	scanMatrixSilent,
	scanMatrixSpoken,
	scanMatrixTransitions,
	scanMatrixUnlisted,
} from '@orkestrel/test'
import { beforeAll, describe, expect, it } from 'vitest'
import {
	buildTimeoutNegativeControls,
	buildTimeoutScenarios,
	createTimeoutScenarioContext,
	readTimeoutMatrix,
	startTimeoutCases,
	TIMEOUT_MATRIX_EVENTS,
	TIMEOUT_MATRIX_GUARDS,
	TIMEOUT_MATRIX_INITIAL,
	TIMEOUT_MATRIX_SPOKEN,
	TIMEOUT_MATRIX_STATES,
	TIMEOUT_MATRIX_TERMINAL,
} from '../../setupServer.js'

describe('Timeout decision and transition matrix', () => {
	const observed: { cases: readonly MatrixCase[] } = { cases: [] }

	beforeAll(async () => {
		observed.cases = Object.freeze(await startTimeoutCases())
	}, 60_000)

	const matrix = readTimeoutMatrix()

	it('passes structural and static pairwise conflict checks', () => {
		const findings = scanMatrix(matrix)
		expect(renderMatrixFindings(findings)).toBe('')
		expect(findings).toEqual([])
	})

	it('proves state-event completeness, determinism, reachability, and terminal immutability', () => {
		const findings = scanMatrixTransitions(matrix, {
			states: TIMEOUT_MATRIX_STATES,
			events: TIMEOUT_MATRIX_EVENTS,
			initial: TIMEOUT_MATRIX_INITIAL,
			terminal: TIMEOUT_MATRIX_TERMINAL,
			guards: TIMEOUT_MATRIX_GUARDS,
		})
		expect(renderMatrixFindings(findings)).toBe('')
		expect(findings).toEqual([])
	})

	it('covers every declared state, event, parentAborted, and zeroMs catalog value', () => {
		expect(scanMatrixUnlisted(matrix, 'from', TIMEOUT_MATRIX_STATES)).toEqual([])
		expect(scanMatrixUnlisted(matrix, 'event', TIMEOUT_MATRIX_EVENTS)).toEqual([])
		expect(scanMatrixUnlisted(matrix, 'parentAborted', [true, false])).toEqual([])
		expect(scanMatrixUnlisted(matrix, 'zeroMs', [true, false])).toEqual([])
	})

	it('matches real observed Timeout executions with zero silent or idle rows', async () => {
		const rawCases = observed.cases
		const distinct = filterMatrixDistinct(rawCases)
		const subjects = distinct.map(({ subject }) => subject)

		expect(renderMatrixFindings(scanMatrixCases(matrix, distinct, 'today'))).toBe('')
		expect(renderMatrixFindings(scanMatrixCases(matrix, distinct, 'ruled'))).toBe('')
		expect(renderMatrixFindings(scanMatrixSilent(matrix, subjects, 'to', 'today'))).toBe('')
		expect(renderMatrixFindings(scanMatrixSilent(matrix, subjects, 'expired', 'today'))).toBe('')
		expect(renderMatrixFindings(scanMatrixSilent(matrix, subjects, 'signal', 'today'))).toBe('')
		expect(renderMatrixFindings(scanMatrixIdle(matrix, subjects, 'today'))).toBe('')
	})

	it('grounds every prose concept in its checked condition columns', () => {
		const findings = scanMatrixSpoken(matrix, TIMEOUT_MATRIX_SPOKEN)
		expect(renderMatrixFindings(findings)).toBe('')
		expect(findings).toEqual([])
	})

	it('executes sequential Timeout lifecycle scenarios end to end', async () => {
		await expect(
			executeScenarios(buildTimeoutScenarios(), createTimeoutScenarioContext),
		).resolves.toBeUndefined()
	})
})

describe('Timeout matrix planted negative controls', () => {
	const matrix = readTimeoutMatrix()
	const controls = buildTimeoutNegativeControls(matrix)
	const observed: { cases: readonly MatrixCase[] } = { cases: [] }

	beforeAll(async () => {
		observed.cases = Object.freeze(await startTimeoutCases())
	}, 60_000)

	it('catches a planted pairwise conflict through scanMatrix', () => {
		const findings = scanMatrix(controls.conflict)
		expect(findings.some((finding) => finding.rule === 'conflict')).toBe(true)
	})

	it('catches a missing transition cell through scanMatrixTransitions', () => {
		const findings = scanMatrixTransitions(controls.missingTransition, {
			states: TIMEOUT_MATRIX_STATES,
			events: TIMEOUT_MATRIX_EVENTS,
			initial: TIMEOUT_MATRIX_INITIAL,
			terminal: TIMEOUT_MATRIX_TERMINAL,
			guards: TIMEOUT_MATRIX_GUARDS,
		})
		expect(findings.some((finding) => finding.rule === 'transition')).toBe(true)
	})

	it('catches a terminal state exit through scanMatrixTransitions', () => {
		const findings = scanMatrixTransitions(controls.terminalExit, {
			states: TIMEOUT_MATRIX_STATES,
			events: TIMEOUT_MATRIX_EVENTS,
			initial: TIMEOUT_MATRIX_INITIAL,
			terminal: TIMEOUT_MATRIX_TERMINAL,
			guards: TIMEOUT_MATRIX_GUARDS,
		})
		expect(findings.some((finding) => finding.detail.includes('terminal state transitions'))).toBe(
			true,
		)
	})

	it('catches an unreachable state through scanMatrixTransitions', () => {
		const findings = scanMatrixTransitions(controls.unreachable, {
			states: TIMEOUT_MATRIX_STATES,
			events: TIMEOUT_MATRIX_EVENTS,
			initial: TIMEOUT_MATRIX_INITIAL,
			terminal: TIMEOUT_MATRIX_TERMINAL,
			guards: TIMEOUT_MATRIX_GUARDS,
		})
		expect(findings.some((finding) => finding.detail.includes('unreachable from initial'))).toBe(
			true,
		)
	})

	it('catches an unlisted catalog value through scanMatrixUnlisted', () => {
		const findings = scanMatrixUnlisted(matrix, 'event', [...TIMEOUT_MATRIX_EVENTS, 'reset'])
		expect(findings).toHaveLength(1)
		expect(findings[0]?.rule).toBe('column')
	})

	it('catches a dropped row and mismatched observation through scanMatrixCases and scanMatrixSilent', async () => {
		const distinct = filterMatrixDistinct(observed.cases)
		const subjects = distinct.map(({ subject }) => subject)

		const droppedCases = scanMatrixCases(controls.droppedRow, distinct, 'today')
		expect(droppedCases.some((finding) => finding.rule === 'outcome')).toBe(true)

		const silentFindings = scanMatrixSilent(controls.droppedRow, subjects, 'to', 'today')
		expect(silentFindings.some((finding) => finding.rule === 'outcome')).toBe(true)

		const mismatched = distinct.map((entry, index) =>
			index === 0 ? { ...entry, observed: { ...entry.observed, to: 'idle' } } : entry,
		)
		expect(
			scanMatrixCases(matrix, mismatched, 'today').some((finding) => finding.rule === 'outcome'),
		).toBe(true)
	})

	it('catches an unreached row through scanMatrixIdle', async () => {
		const distinct = filterMatrixDistinct(observed.cases)
		const partialSubjects = distinct
			.map(({ subject }) => subject)
			.filter((subject) => subject.zeroMs !== true)

		const findings = scanMatrixIdle(matrix, partialSubjects, 'today')
		expect(findings.some((finding) => finding.id === 'timeout-9')).toBe(true)
	})

	it('catches ungrounded prose through scanMatrixSpoken', () => {
		const findings = scanMatrixSpoken(controls.ungroundedProse, TIMEOUT_MATRIX_SPOKEN)
		expect(findings.some((finding) => finding.rule === 'condition')).toBe(true)
	})
})
