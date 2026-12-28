import { NextResponse } from 'next/server'

export function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status })
}

export const notSignedIn = () => fail('Your session has ended. Sign in again.', 401)

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null)
  return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {}
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)
}
