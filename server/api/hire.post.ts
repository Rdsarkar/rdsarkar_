import { createError, defineEventHandler, readBody } from 'h3'
import { useRuntimeConfig } from '#imports'

interface HireBody {
  name?: string
  email?: string
  company?: string
  message?: string
}

const isEmail = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)

/**
 * Receives the `sudo hire rajdeep` form.
 *
 * By default it only logs the submission to the server console. Set
 * NUXT_CONTACT_WEBHOOK_URL (Slack/Discord/Zapier/Formspree...) and the payload is
 * forwarded there, which is enough for a static-ish deploy on Vercel/Netlify.
 */
export default defineEventHandler(async (event) => {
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
    await $fetch(webhook, {
      method: 'POST',
      body: {
        text: `New hire enquiry from ${name} <${email}>${company ? ` @ ${company}` : ''}\n\n${message}`,
        ...payload,
      },
    })
  } else {
    console.info('[hire] submission received', payload)
  }

  return { ok: true, status: 201 }
})
