# API.md

## API architecture

Nitro (Nuxt's server engine) with file-based routing under `server/api/`. There
is exactly **one** endpoint. The filename encodes the method:
`hire.post.ts` → `POST /api/hire`.

- No API versioning, no `/v1` prefix. Strings like `GET /api/v1/contact` and
  `POST /api/v1/offers` that appear in the terminal output
  (`composables/useCommands.ts`, `components/HireModal.vue`) are **decorative
  CV theatre and are not routes**. Requesting them returns a 404.
- No authentication on any route. No API keys, no tokens, no sessions.
- No CORS configuration — Nitro's defaults apply and the only caller is the
  site's own page.
- No OpenAPI/Swagger document exists.
- The endpoint disappears on a static deploy (`npm run generate`); the client
  falls back to `mailto:`. See [DEPLOYMENT.md](DEPLOYMENT.md).

## `POST /api/hire`

Receives the `sudo hire rajdeep` contact form.

**Source**: `server/api/hire.post.ts`
**Called from**: `components/HireModal.vue:41` — `$fetch('/api/hire', { method: 'POST', body: form.value })`
**Authentication**: none. Public and unauthenticated, but **rate limited**.

### Request

`Content-Type: application/json`. Body read with `readBody<HireBody>(event)`.

| Field | Type | Required | Validation | Max length |
| --- | --- | --- | --- | --- |
| `name` | string | yes | trimmed length ≥ 2 | 120, truncated |
| `email` | string | yes | `/^[^@\s]+@[^@\s]+\.[^@\s]+$/` | 160, truncated |
| `company` | string | no | none | 160, truncated |
| `message` | string | yes | trimmed length ≥ 5 | 4000, truncated |

Every field is coerced with `.toString().trim().slice(0, n)` before validation,
so over-long input is silently truncated rather than rejected. Unknown fields in
the body are ignored.

Example:

```bash
curl -X POST http://localhost:3000/api/hire \
  -H 'Content-Type: application/json' \
  -d '{"name":"Alex Doe","email":"alex@example.com","company":"Example Ltd","message":"We have a Go backend role."}'
```

### Response — success

HTTP **200** with:

```json
{ "ok": true, "status": 201 }
```

Note the mismatch: the body claims `201` (matching the site's
`POST /api/v1/offers → 201 Created` theatre) but the HTTP status is 200, because
the handler returns a value rather than setting a status. The client only checks
that the request did not throw, so this is cosmetic — but do not treat
`status: 201` as the HTTP status. Logged in
[docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md).

### Rate limiting

**3 submissions per IP address per 60 seconds.** Every attempt counts, valid or
not, and the check runs *before* the body is read.

The client address comes from `CF-Connecting-IP` (set by Cloudflare), falling
back to `X-Forwarded-For`, then the literal `'unknown'`.

Exceeding it returns HTTP **429** with a `retry-after: 60` header:

```json
{
  "error": true,
  "url": "/api/hire",
  "statusCode": 429,
  "statusMessage": "Too many submissions",
  "message": "Too many submissions"
}
```

The limiter is an in-memory `Map` in the handler module. **It is not durable**:
each Worker isolate holds its own copy and loses it on cold start, so a
distributed flood can still get through. It stops the naive case at zero cost
and with no binding. Cloudflare WAF rate limiting is the durable answer — see
[docs/SECURITY.md](docs/SECURITY.md).

### Response — validation failure

HTTP **422**, thrown via `createError({ statusCode: 422, statusMessage: 'Invalid submission' })`.
Nitro's standard error envelope:

```json
{
  "url": "/api/hire",
  "statusCode": 422,
  "statusMessage": "Invalid submission",
  "message": "Invalid submission"
}
```

No field-level detail is returned. The client does not parse it: `HireModal.vue`
shows `e.message` or the fallback string `'Could not send.'` plus a `mailto:`
link.

### Response — webhook failure

If `NUXT_CONTACT_WEBHOOK_URL` is set and the outbound `$fetch` rejects, the
error is caught: the submission is written to the server log with
`console.error('[hire] webhook delivery failed, submission kept in the log', …)`
and the client still receives **200** `{ ok: true, status: 201 }`.

An enquiry is therefore never lost because the webhook was down. Verified
against a running build with an unreachable webhook URL.

### Side effects

Branching on `useRuntimeConfig(event).contactWebhookUrl`:

| Configured | Behaviour |
| --- | --- |
| empty (default) | `console.info('[hire] submission received', payload)` — server log only, nothing stored or delivered |
| set, reachable | `await $fetch(webhook, { method: 'POST', body: { text, ...payload } })` |
| set, failing | caught; `console.error(…)` with the full payload, client still gets 200 |

The forwarded body is the validated payload plus a pre-formatted `text` field,
shaped for Slack-style incoming webhooks:

```json
{
  "text": "New hire enquiry from Alex Doe <alex@example.com> @ Example Ltd\n\nWe have a Go backend role.",
  "name": "Alex Doe",
  "email": "alex@example.com",
  "company": "Example Ltd",
  "message": "We have a Go backend role.",
  "at": "2026-11-30T00:00:00.000Z"
}
```

`at` is `new Date().toISOString()`, set server-side. The ` @ Company` fragment
is omitted when `company` is empty.

Nothing is written to a database, file or queue. See [DATABASE.md](DATABASE.md).

### Client-side validation

`HireModal.vue:29-34` applies the same rules before enabling the submit button:
`name.trim().length > 1`, the identical email regex, and
`message.trim().length > 4`. The `company` field is never validated. Server
validation is authoritative; keep the two in step if you change either.

## Methods and routes summary

| Method | Path | Auth | Source | Notes |
| --- | --- | --- | --- | --- |
| `POST` | `/api/hire` | none | `server/api/hire.post.ts` | the only endpoint; 3/min per IP |
| `GET` | `/` | none | `pages/index.vue` | SSR page |
| `GET` | `/resume.pdf`, `/og.png`, `/favicon.svg`, `/robots.txt` | none | `public/` | static files |

Any other method on `/api/hire` (`GET`, `PUT`, `DELETE`) is unhandled and
returns a 404 — the `.post.ts` suffix scopes the handler to `POST`.

## Validation and error conventions

- Throttle before parsing: the rate-limit check runs before `readBody`, so a
  flood is rejected without reading its payload.
- Validate on the server regardless of client checks.
- Coerce and bound input before testing it.
- `throw createError({ statusCode, statusMessage })` — never return an error
  object with a 200.
- Do not leak internals in `statusMessage`.
- Give the client a usable fallback on failure (here: `mailto:`).

## External API integrations

One, optional and user-configured: the contact webhook. There is no payment
gateway, no email provider SDK, no analytics, no authentication provider and no
CMS. Full detail in [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

Google Fonts is a stylesheet `<link>` from `nuxt.config.ts`, not an API call.
