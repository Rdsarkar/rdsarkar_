import {
  createError,
  defineEventHandler,
  getRequestHeader,
  getRequestIP,
  readBody,
  setResponseHeader,
} from 'h3'
import { useRuntimeConfig } from '#imports'

interface HireBody {
  name?: string
  email?: string
  company?: string
  message?: string
}

const isEmail = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)

/* ---------------------------------------------------------------- throttle */

/** Submissions allowed from one address per window. */
const RATE_LIMIT = 3
/** Length of the window, in milliseconds. */
const RATE_WINDOW_MS = 60_000
/** Hard cap on tracked addresses, so the map cannot grow without bound. */
const RATE_MAX_KEYS = 5_000

const hits = new Map<string, number[]>()

/**
 * Per-address throttle, counting every attempt rather than only valid ones.
 *
 * Deliberately in-memory: it costs nothing, needs no binding and stops the
 * naive case. It is NOT durable -- each Worker isolate keeps its own map and
 * loses it on cold start, so a distributed flood can still get through.
 * Cloudflare's WAF rate limiting is the durable defence; see docs/SECURITY.md.
 */
function isRateLimited(key: string, now: number): boolean {
  if (hits.size > RATE_MAX_KEYS) hits.clear()

  const recent = (hits.get(key) ?? []).filter((at) => now - at < RATE_WINDOW_MS)

  if (recent.length >= RATE_LIMIT) {
    hits.set(key, recent)
    return true
  }

  recent.push(now)
  hits.set(key, recent)
  return false
}

/* ----------------------------------------------------------------- handler */

/**
 * Receives the `sudo hire rajdeep` form.
 *
 * By default it only logs the submission to the server console. Set
 * NUXT_CONTACT_WEBHOOK_URL (Slack/Discord/Zapier/Formspree...) and the payload is
 * forwarded there, which is enough for a static-ish deploy on Vercel/Netlify.
 *
 * A failed forward is never fatal: the submission is logged instead, so an
 * enquiry is never lost because the webhook was down.
 */
export default defineEventHandler(async (event) => {
  const ip =
    getRequestHeader(event, 'cf-connecting-ip') ||
    getRequestIP(event, { xForwardedFor: true }) ||
    'unknown'

  if (isRateLimited(ip, Date.now())) {
    setResponseHeader(event, 'retry-after', Math.ceil(RATE_WINDOW_MS / 1000))
    throw createError({ statusCode: 429, statusMessage: 'Too many submissions' })
  }

  const body = await readBody<HireBody>(event)

  const name = (body?.name ?? '').toString().trim().slice(0, 120)
  const email = (body?.email ?? '').toString().trim().slice(0, 160)
  const company = (body?.company ?? '').toString().trim().slice(0, 160)
  const message = (body?.message ?? '').toString().trim().slice(0, 4000)

  if (name.length < 2 || !isEmail(email) || message.length < 5) {
    throw createError({ statusCode: 422, statusMessage: 'Invalid submission' })
  }

  const payload = { name, email, company, message, at: new Date().toISOString() }
  const webhook = String(useRuntimeConfig(event).contactWebhookUrl || '')

  if (webhook) {
    try {
      await $fetch(webhook, {
        method: 'POST',
        body: {
          text: `New hire enquiry from ${name} <${email}>${company ? ` @ ${company}` : ''}\n\n${message}`,
          ...payload,
        },
      })
    } catch (error) {
      // Never lose an enquiry because the webhook is unreachable.
      console.error('[hire] webhook delivery failed, submission kept in the log', payload, error)
    }
  } else {
    console.info('[hire] submission received', payload)
  }

  return { ok: true, status: 201 }
})
