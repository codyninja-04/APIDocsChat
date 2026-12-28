import type { SupabaseClient } from '@supabase/supabase-js'
import type { Plan } from './types'

/** The database enforces the same numbers, see 001_initial_schema.sql. */
export const LIMITS = {
  free: { docs: 3, questions: 20, docChars: 50_000 },
  pro: { docs: null, questions: null, docChars: 200_000 },
} as const

export interface PlanState {
  plan: Plan
  docs: number
  questions: number
  docsLeft: number | null
  questionsLeft: number | null
  docChars: number
  defaultLanguage: string
}

/** Questions reset on the first of the month, UTC. */
export function monthStart(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
}

export function nextReset(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
}

function left(limit: number | null, used: number): number | null {
  return limit === null ? null : Math.max(0, limit - used)
}

export function planState(plan: Plan, docs: number, questions: number, defaultLanguage = 'javascript'): PlanState {
  const limits = LIMITS[plan]
  return {
    plan,
    docs,
    questions,
    docsLeft: left(limits.docs, docs),
    questionsLeft: left(limits.questions, questions),
    docChars: limits.docChars,
    defaultLanguage,
  }
}

export async function getPlanState(supabase: SupabaseClient, userId: string): Promise<PlanState> {
  const [profile, docs, questions] = await Promise.all([
    supabase.from('profiles').select('plan, default_language').eq('id', userId).maybeSingle(),
    supabase.from('doc_sources').select('id', { count: 'exact', head: true }).eq('user_id', userId),
    supabase
      .from('question_usage')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('created_at', monthStart().toISOString()),
  ])

  return planState(
    profile.data?.plan === 'pro' ? 'pro' : 'free',
    docs.count ?? 0,
    questions.count ?? 0,
    profile.data?.default_language
  )
}
