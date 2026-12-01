import type { TimeoutInterface } from '@src/core'
import { createTimeout } from '@src/core'
import type {
	Matrix,
	MatrixCase,
	MatrixSubject,
	StateScenario,
	StateTransition,
} from '@orkestrel/test'
import { resolveRoot, waitForDelay } from '@orkestrel/test'
import { readMatrix } from '@orkestrel/test/server'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Names the observable lifecycle states of a `Timeout` handle. */
export type TimeoutLifecycleState = 'idle' | 'armed' | 'expired' | 'parent-aborted'

/** Names the lifecycle events driven against a `Timeout` handle. */
export type TimeoutLifecycleEvent = 'start' | 'clear' | 'expire' | 'parentAbort'

/** Names the observable signal outcome of a `Timeout` transition. */
export type TimeoutSignalOutcome = 'kept' | 'fresh' | 'aborted'

/** Describes one concrete `(from, event, parentAborted, zeroMs)` case driven against `Timeout`. */
export interface TimeoutCaseSpec {
	readonly label: string
	readonly from: TimeoutLifecycleState
	readonly event: TimeoutLifecycleEvent
	readonly parentAborted: boolean
	readonly zeroMs: boolean
}

/** Holds the real `Timeout` and optional parent `AbortController` driven by a `StateScenario`. */
export interface TimeoutScenarioContext {
	readonly timeout: TimeoutInterface
	readonly parent: AbortController
	readonly waitMs: number
}

/** Lists all declared `Timeout` lifecycle states in catalog order. */
export const TIMEOUT_MATRIX_STATES: readonly TimeoutLifecycleState[] = Object.freeze([
	'idle',
	'armed',
	'expired',
	'parent-aborted',
])

/** Lists all declared `Timeout` lifecycle events in catalog order. */
export const TIMEOUT_MATRIX_EVENTS: readonly TimeoutLifecycleEvent[] = Object.freeze([
	'start',
	'clear',
	'expire',
	'parentAbort',
])

/** Lists initial `Timeout` lifecycle states for reachability analysis. */
export const TIMEOUT_MATRIX_INITIAL: readonly TimeoutLifecycleState[] = Object.freeze(['idle'])

/** Lists absorbing terminal `Timeout` lifecycle states. */
export const TIMEOUT_MATRIX_TERMINAL: readonly TimeoutLifecycleState[] = Object.freeze([
	'parent-aborted',
])

/** Lists guard assignments checked across every `(state, event)` transition cell. */
export const TIMEOUT_MATRIX_GUARDS: readonly MatrixSubject[] = Object.freeze([
	{ parentAborted: false, zeroMs: false },
	{ parentAborted: false, zeroMs: true },
	{ parentAborted: true, zeroMs: false },
	{ parentAborted: true, zeroMs: true },
])

/** Lists prose concepts in `why` cells and the condition columns that ground them. */
export const TIMEOUT_MATRIX_SPOKEN: ReadonlyArray<
	readonly [pattern: RegExp, fields: readonly string[]]
> = Object.freeze([
	[/\bstart(?:ing)?\b/iu, ['event']],
	[/\bclear(?:ing)?\b/iu, ['event']],
	[/\bexpir(?:e|ed|y)\b/iu, ['from', 'event']],
	[/\bzero\b/iu, ['zeroMs']],
	[/\bparent\b/iu, ['from', 'event', 'parentAborted']],
])

/** Lists the real `(from, event, parentAborted, zeroMs)` corpus covering every matrix row. */
export const TIMEOUT_CASE_SPECS: readonly TimeoutCaseSpec[] = Object.freeze([
	{
		label: 'idle + start (clear parent)',
		from: 'idle',
		event: 'start',
		parentAborted: false,
		zeroMs: false,
	},
	{
		label: 'idle + start (zeroMs, clear parent)',
		from: 'idle',
		event: 'start',
		parentAborted: false,
		zeroMs: true,
	},
	{
		label: 'idle + start (abortedParent)',
		from: 'idle',
		event: 'start',
		parentAborted: true,
		zeroMs: false,
	},
	{
		label: 'idle + clear (clear parent)',
		from: 'idle',
		event: 'clear',
		parentAborted: false,
		zeroMs: false,
	},
	{
		label: 'idle + clear (abortedParent)',
		from: 'idle',
		event: 'clear',
		parentAborted: true,
		zeroMs: false,
	},
	{
		label: 'idle + expire',
		from: 'idle',
		event: 'expire',
		parentAborted: false,
		zeroMs: false,
	},
	{
		label: 'idle + parentAbort',
		from: 'idle',
		event: 'parentAbort',
		parentAborted: false,
		zeroMs: false,
	},
	{
		label: 'armed + start',
		from: 'armed',
		event: 'start',
		parentAborted: false,
		zeroMs: false,
	},
	{
		label: 'armed + clear',
		from: 'armed',
		event: 'clear',
		parentAborted: false,
		zeroMs: false,
	},
	{
		label: 'armed + expire (zeroMs)',
		from: 'armed',
		event: 'expire',
		parentAborted: false,
		zeroMs: true,
	},
	{
		label: 'armed + expire (positive ms)',
		from: 'armed',
		event: 'expire',
		parentAborted: false,
		zeroMs: false,
	},
	{
		label: 'armed + parentAbort',
		from: 'armed',
		event: 'parentAbort',
		parentAborted: false,
		zeroMs: false,
	},
	{
		label: 'expired + start (clear parent)',
		from: 'expired',
		event: 'start',
		parentAborted: false,
		zeroMs: false,
	},
	{
		label: 'expired + start (abortedParent)',
		from: 'expired',
		event: 'start',
		parentAborted: true,
		zeroMs: false,
	},
	{
		label: 'expired + clear (clear parent)',
		from: 'expired',
		event: 'clear',
		parentAborted: false,
		zeroMs: false,
	},
	{
		label: 'expired + clear (abortedParent)',
		from: 'expired',
		event: 'clear',
		parentAborted: true,
		zeroMs: false,
	},
	{
		label: 'expired + expire',
		from: 'expired',
		event: 'expire',
		parentAborted: false,
		zeroMs: false,
	},
	{
		label: 'expired + parentAbort',
		from: 'expired',
		event: 'parentAbort',
		parentAborted: false,
		zeroMs: false,
	},
	{
		label: 'parent-aborted + start',
		from: 'parent-aborted',
		event: 'start',
		parentAborted: true,
		zeroMs: false,
	},
	{
		label: 'parent-aborted + clear',
		from: 'parent-aborted',
		event: 'clear',
		parentAborted: true,
		zeroMs: false,
	},
	{
		label: 'parent-aborted + expire',
		from: 'parent-aborted',
		event: 'expire',
		parentAborted: true,
		zeroMs: false,
	},
	{
		label: 'parent-aborted + parentAbort',
		from: 'parent-aborted',
		event: 'parentAbort',
		parentAborted: true,
		zeroMs: false,
	},
])

const TIMEOUT_MS = 10
const TIMEOUT_SETTLE_MS = 35
const ZERO_SETTLE_MS = 10

/** Resolves the absolute directory containing the package's Markdown decision matrices. */
export function resolveTimeoutMatrixDirectory(): string {
	const root = fileURLToPath(resolveRoot(import.meta))
	return join(root, 'tests', 'fixtures', 'matrices')
}

/** Reads and parses the `timeout` Markdown decision matrix from `tests/fixtures/matrices/`. */
export function readTimeoutMatrix(): Matrix {
	return readMatrix(resolveTimeoutMatrixDirectory(), 'timeout')
}

/** Arranges a real `Timeout` and parent `AbortController` into the requested starting state. */
export async function arrangeTimeoutContext(
	from: TimeoutLifecycleState,
	parentAborted: boolean,
	zeroMs: boolean,
): Promise<TimeoutScenarioContext> {
	const ms = zeroMs ? 0 : TIMEOUT_MS
	const waitMs = zeroMs ? ZERO_SETTLE_MS : TIMEOUT_SETTLE_MS
	const parent = new AbortController()
	const timeout = createTimeout({ ms, signal: parent.signal })

	if (from === 'idle') {
		if (parentAborted) parent.abort()
		return { timeout, parent, waitMs }
	}
	if (from === 'armed') {
		timeout.start()
		return { timeout, parent, waitMs }
	}
	if (from === 'expired') {
		timeout.start()
		await waitForDelay(waitMs)
		if (parentAborted) parent.abort()
		return { timeout, parent, waitMs }
	}
	timeout.start()
	parent.abort()
	return { timeout, parent, waitMs }
}

/** Applies one lifecycle event against a real `TimeoutScenarioContext`. */
export async function applyTimeoutEvent(
	context: TimeoutScenarioContext,
	event: TimeoutLifecycleEvent,
): Promise<void> {
	if (event === 'start') {
		context.timeout.start()
		return
	}
	if (event === 'clear') {
		context.timeout.clear()
		return
	}
	if (event === 'expire') {
		await waitForDelay(context.waitMs)
		return
	}
	context.parent.abort()
}

/** Infers the post-event observable `Timeout` lifecycle state through real public probes. */
export async function probeTimeoutState(
	context: TimeoutScenarioContext,
): Promise<TimeoutLifecycleState> {
	if (context.timeout.expired) return 'expired'
	await waitForDelay(context.waitMs)
	if (context.timeout.expired) return 'armed'
	context.timeout.start()
	await waitForDelay(context.waitMs)
	return context.timeout.expired ? 'idle' : 'parent-aborted'
}

/** Measures one real `MatrixCase` by executing a `TimeoutCaseSpec` against a real `Timeout`. */
export async function observeTimeoutCase(spec: TimeoutCaseSpec): Promise<MatrixCase> {
	const context = await arrangeTimeoutContext(spec.from, spec.parentAborted, spec.zeroMs)
	const beforeSignal = context.timeout.signal
	const beforeAborted = beforeSignal.aborted
	await applyTimeoutEvent(context, spec.event)

	const expired = context.timeout.expired ? 'yes' : 'no'
	const signal: TimeoutSignalOutcome =
		context.timeout.signal !== beforeSignal
			? 'fresh'
			: !beforeAborted && context.timeout.signal.aborted
				? 'aborted'
				: 'kept'
	const to = await probeTimeoutState(context)
	context.timeout.clear()

	return {
		label: spec.label,
		subject: {
			from: spec.from,
			event: spec.event,
			parentAborted: spec.parentAborted,
			zeroMs: spec.zeroMs,
		},
		observed: { to, expired, signal },
	}
}

/** Runs all `TIMEOUT_CASE_SPECS` against real `Timeout` instances and collects their observed cases. */
export async function collectTimeoutCases(): Promise<readonly MatrixCase[]> {
	const cases: MatrixCase[] = []
	for (const spec of TIMEOUT_CASE_SPECS) {
		cases.push(await observeTimeoutCase(spec))
	}
	return cases
}

/** Builds sequential `StateScenario` rows verifying `Timeout` lifecycle transitions, including `zeroMs` and `abortedParent`. */
export function buildTimeoutScenarios(): ReadonlyArray<
	StateScenario<TimeoutLifecycleState, TimeoutLifecycleEvent, TimeoutScenarioContext>
> {
	const transitions: ReadonlyArray<{
		readonly transition: StateTransition<TimeoutLifecycleState, TimeoutLifecycleEvent>
		readonly parentAborted: boolean
	}> = [
		{
			transition: {
				name: 'idle arms on start',
				from: 'idle',
				event: 'start',
				to: 'armed',
			},
			parentAborted: false,
		},
		{
			transition: {
				name: 'zeroMs idle arms on start',
				from: 'idle',
				event: 'start',
				to: 'armed',
			},
			parentAborted: false,
		},
		{
			transition: {
				name: 'zeroMs armed expires on next turn',
				from: 'armed',
				event: 'expire',
				to: 'expired',
			},
			parentAborted: false,
		},
		{
			transition: {
				name: 'armed expires after deadline',
				from: 'armed',
				event: 'expire',
				to: 'expired',
			},
			parentAborted: false,
		},
		{
			transition: {
				name: 'armed returns to idle on clear',
				from: 'armed',
				event: 'clear',
				to: 'idle',
			},
			parentAborted: false,
		},
		{
			transition: {
				name: 'armed re-arms on start',
				from: 'armed',
				event: 'start',
				to: 'armed',
			},
			parentAborted: false,
		},
		{
			transition: {
				name: 'armed enters parent-aborted on parentAbort',
				from: 'armed',
				event: 'parentAbort',
				to: 'parent-aborted',
			},
			parentAborted: false,
		},
		{
			transition: {
				name: 'abortedParent idle enters parent-aborted on start',
				from: 'idle',
				event: 'start',
				to: 'parent-aborted',
			},
			parentAborted: true,
		},
		{
			transition: {
				name: 'expired re-arms on start with fresh signal',
				from: 'expired',
				event: 'start',
				to: 'armed',
			},
			parentAborted: false,
		},
		{
			transition: {
				name: 'expired resets to idle on clear with fresh signal',
				from: 'expired',
				event: 'clear',
				to: 'idle',
			},
			parentAborted: false,
		},
		{
			transition: {
				name: 'expired preserves expiry on parentAbort',
				from: 'expired',
				event: 'parentAbort',
				to: 'expired',
			},
			parentAborted: false,
		},
		{
			transition: {
				name: 'parent-aborted stays inert on start',
				from: 'parent-aborted',
				event: 'start',
				to: 'parent-aborted',
			},
			parentAborted: true,
		},
		{
			transition: {
				name: 'parent-aborted stays inert on clear',
				from: 'parent-aborted',
				event: 'clear',
				to: 'parent-aborted',
			},
			parentAborted: true,
		},
	]

	return transitions.map(({ transition, parentAborted }) => ({
		transition,
		arrange: async (context, state) => {
			if (state === 'armed') {
				context.timeout.start()
				return
			}
			if (state === 'expired') {
				context.timeout.start()
				await waitForDelay(context.waitMs)
				return
			}
			if (state === 'idle' && parentAborted) {
				context.parent.abort()
				return
			}
			if (state === 'parent-aborted') {
				context.timeout.start()
				context.parent.abort()
			}
		},
		act: async (context, event) => {
			await applyTimeoutEvent(context, event)
		},
		assert: async (context, expected) => {
			const observed = await probeTimeoutState(context)
			if (observed !== expected) {
				throw new Error(`Expected ${expected} but observed ${observed}`)
			}
			context.timeout.clear()
		},
	}))
}

/** Creates a fresh `TimeoutScenarioContext` for `executeScenarios` matching the scenario's options. */
export function createTimeoutScenarioContext(
	scenario: StateScenario<TimeoutLifecycleState, TimeoutLifecycleEvent, TimeoutScenarioContext>,
): TimeoutScenarioContext {
	const zeroMs = scenario.transition.name.includes('zeroMs')
	const ms = zeroMs ? 0 : TIMEOUT_MS
	const waitMs = zeroMs ? ZERO_SETTLE_MS : TIMEOUT_SETTLE_MS
	const parent = new AbortController()
	return {
		timeout: createTimeout({ ms, signal: parent.signal }),
		parent,
		waitMs,
	}
}

/** Produces planted negative-control matrices for each matrix scanner family. */
export function buildTimeoutNegativeControls(matrix: Matrix): {
	readonly conflict: Matrix
	readonly missingTransition: Matrix
	readonly terminalExit: Matrix
	readonly unreachable: Matrix
	readonly ungroundedProse: Matrix
	readonly droppedRow: Matrix
} {
	const firstRow = matrix.rows[0]
	const lastRow = matrix.rows[matrix.rows.length - 1]
	if (firstRow === undefined || lastRow === undefined) {
		throw new Error('Timeout matrix must contain rows to build negative controls')
	}

	const conflict: Matrix = {
		...matrix,
		rows: [
			...matrix.rows,
			{
				...firstRow,
				id: 'timeout-999',
				outcomes: firstRow.outcomes.map((outcome) =>
					outcome.key === 'to' ? { key: 'to', value: 'idle' } : outcome,
				),
				why: 'Planted conflict control.',
			},
		],
	}

	const missingTransition: Matrix = {
		...matrix,
		rows: matrix.rows.filter((row) => row.id !== 'timeout-7'),
	}

	const terminalExit: Matrix = {
		...matrix,
		rows: matrix.rows.map((row) =>
			row.id === lastRow.id
				? {
						...row,
						outcomes: row.outcomes.map((outcome) =>
							outcome.key === 'to' ? { key: 'to', value: 'idle' } : outcome,
						),
					}
				: row,
		),
	}

	const unreachable: Matrix = {
		...matrix,
		rows: matrix.rows.map((row) =>
			row.id === 'timeout-9' || row.id === 'timeout-10'
				? {
						...row,
						outcomes: row.outcomes.map((outcome) =>
							outcome.key === 'to' ? { key: 'to', value: 'armed' } : outcome,
						),
					}
				: row,
		),
	}

	const ungroundedProse: Matrix = {
		...matrix,
		rows: [
			...matrix.rows.slice(0, -1),
			{
				...lastRow,
				checks: [{ field: 'zeroMs', comparison: 'equals', value: false }],
				why: 'Parent abort occurs without checking from or event.',
			},
		],
	}

	const droppedRow: Matrix = {
		...matrix,
		rows: matrix.rows.slice(0, -1),
	}

	return {
		conflict,
		missingTransition,
		terminalExit,
		unreachable,
		ungroundedProse,
		droppedRow,
	}
}
