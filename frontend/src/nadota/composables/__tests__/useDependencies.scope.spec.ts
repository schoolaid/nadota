import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { nextTick, ref } from 'vue'
import { resolveScopeState, useDependencies } from '../useDependencies'
import { FieldType } from '../../types/FieldType'
import type { FieldConfig } from '../../types/FieldConfig'

const lookup = (key: string, extra: Partial<FieldConfig> = {}): FieldConfig => ({
  id: key,
  key,
  label: key,
  type: FieldType.LOOKUP,
  ...extra,
})

const scoped = (key: string, scope: Array<{ field: string; optional?: boolean }>, extra: Partial<FieldConfig> = {}): FieldConfig => {
  const { dependencies, ...rest } = extra
  return {
    id: key,
    key,
    label: key,
    type: FieldType.BELONGS_TO,
    dependencies: {
      fields: scope.map((s) => s.field),
      options: { scope },
      clearOnChange: true,
      ...dependencies,
    },
    ...rest,
  }
}

describe('resolveScopeState', () => {
  it('returns undefined when the field declares no scope', () => {
    expect(resolveScopeState(undefined, { grade: 5 })).toBeUndefined()
    expect(resolveScopeState([], { grade: 5 })).toBeUndefined()
  })

  it('is unsatisfied while a strict scope has no value and sends nothing for it', () => {
    const state = resolveScopeState([{ field: 'grade' }], { grade: null })
    expect(state).toEqual({ params: {}, satisfied: false, missing: ['grade'] })
  })

  it('treats empty string and empty array as no value', () => {
    expect(resolveScopeState([{ field: 'grade' }], { grade: '' })?.satisfied).toBe(false)
    expect(resolveScopeState([{ field: 'grade' }], { grade: [] })?.satisfied).toBe(false)
  })

  it('builds scope[<field>] params once the observed field has a value', () => {
    const state = resolveScopeState([{ field: 'grade' }], { grade: 5, other: 'x' })
    expect(state).toEqual({ params: { scope: { grade: 5 } }, satisfied: true, missing: [] })
  })

  it('keeps 0 and arrays as real values', () => {
    expect(resolveScopeState([{ field: 'grade' }], { grade: 0 })?.params).toEqual({ scope: { grade: 0 } })
    expect(resolveScopeState([{ field: 'grade' }], { grade: [5, 7] })?.params).toEqual({ scope: { grade: [5, 7] } })
  })

  it('an optional scope never blocks and is simply omitted while empty', () => {
    const empty = resolveScopeState([{ field: 'campus', optional: true }], { campus: null })
    expect(empty).toEqual({ params: {}, satisfied: true, missing: [] })

    const filled = resolveScopeState([{ field: 'campus', optional: true }], { campus: 2 })
    expect(filled?.params).toEqual({ scope: { campus: 2 } })
  })

  it('combines several scopes and reports only the strict ones still missing', () => {
    const state = resolveScopeState(
      [{ field: 'grade' }, { field: 'campus', optional: true }, { field: 'level' }],
      { grade: 5, campus: null, level: undefined },
    )
    expect(state).toEqual({ params: { scope: { grade: 5 } }, satisfied: false, missing: ['level'] })
  })
})

describe('useDependencies – option scopes', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('exposes the scope state after initializeFields', () => {
    const fields = [lookup('grade'), scoped('student', [{ field: 'grade' }])]
    const values = ref<Record<string, unknown>>({ grade: null, student: null })

    const deps = useDependencies(fields, values)
    deps.initializeFields()

    expect(deps.isScopeSatisfied('student')).toBe(false)
    expect(deps.getScopeParams('student')).toBeUndefined()
    expect(deps.getScopeState('student')?.missing).toEqual(['grade'])
    // A field without scopes is always satisfied
    expect(deps.isScopeSatisfied('grade')).toBe(true)
    expect(deps.getScopeParams('grade')).toBeUndefined()
  })

  it('updates the scope params and clears the dependent when the observed field changes', async () => {
    const fields = [lookup('grade'), scoped('student', [{ field: 'grade' }])]
    const values = ref<Record<string, unknown>>({ grade: null, student: null })
    const onClearValue = vi.fn()

    const deps = useDependencies(fields, values, { onClearValue })
    deps.initializeFields()
    await nextTick()
    expect(onClearValue).not.toHaveBeenCalled()

    values.value.grade = 5
    await nextTick()

    expect(onClearValue).toHaveBeenCalledWith('student')
    expect(deps.isScopeSatisfied('student')).toBe(true)
    expect(deps.getScopeParams('student')).toEqual({ scope: { grade: 5 } })
  })

  it('does not fire clearOnChange for the values the form already had on load', async () => {
    const fields = [lookup('grade'), scoped('student', [{ field: 'grade' }])]
    // Edit mode: the saved student is present, the (never persisted) lookup is empty
    const values = ref<Record<string, unknown>>({ grade: null, student: 42 })
    const onClearValue = vi.fn()

    const deps = useDependencies(fields, values, { onClearValue })
    deps.initializeFields()
    await nextTick()

    expect(onClearValue).not.toHaveBeenCalled()
    expect(values.value.student).toBe(42)
    expect(deps.isScopeSatisfied('student')).toBe(false)
  })

  it('cascades through several levels (level → grade → student)', async () => {
    const fields = [
      lookup('level'),
      scoped('grade', [{ field: 'level' }], { type: FieldType.LOOKUP }),
      scoped('student', [{ field: 'grade' }]),
    ]
    const values = ref<Record<string, unknown>>({ level: null, grade: null, student: null })
    const onClearValue = vi.fn((key: string) => {
      values.value[key] = null
    })

    const deps = useDependencies(fields, values, { onClearValue })
    deps.initializeFields()
    await nextTick()

    values.value.level = 1
    await nextTick()
    expect(deps.getScopeParams('grade')).toEqual({ scope: { level: 1 } })
    expect(deps.isScopeSatisfied('student')).toBe(false)

    values.value.grade = 5
    await nextTick()
    expect(deps.getScopeParams('student')).toEqual({ scope: { grade: 5 } })
    expect(deps.isScopeSatisfied('student')).toBe(true)

    // Changing the top level clears the grade, which in turn clears the student
    values.value.level = 2
    await nextTick()
    expect(onClearValue).toHaveBeenCalledWith('grade')
    await nextTick()
    expect(onClearValue).toHaveBeenCalledWith('student')
    expect(deps.isScopeSatisfied('student')).toBe(false)
  })

  it('honours debounce before refreshing the scope params', async () => {
    const fields = [
      lookup('grade'),
      scoped('student', [{ field: 'grade' }], { dependencies: { debounce: 200 } }),
    ]
    const values = ref<Record<string, unknown>>({ grade: null, student: null })

    const deps = useDependencies(fields, values)
    deps.initializeFields()
    await nextTick()

    values.value.grade = 5
    await nextTick()
    expect(deps.isScopeSatisfied('student')).toBe(false)

    vi.advanceTimersByTime(250)
    expect(deps.isScopeSatisfied('student')).toBe(true)
    expect(deps.getScopeParams('student')).toEqual({ scope: { grade: 5 } })
  })
})
