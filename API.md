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
**Authentication**: none. Public and unauthenticated.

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
error propagates uncaught and Nitro returns a **500**. The submission is lost —
it is not logged as a fallback. See
[docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md).

### Side effects

Branching on `useRuntimeConfig(event).contactWebhookUrl`:

| Configured | Behaviour |
| --- | --- |
| empty (default) | `console.info('[hire] submission received', payload)` — server log only, nothing stored or delivered |
| set | `await $fetch(webhook, { method: 'POST', body: { text, ...payload } })` |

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
| `POST` | `/api/hire` | none | `server/api/hire.post.ts` | the only endpoint |
| `GET` | `/` | none | `pages/index.vue` | SSR page |
| `GET` | `/resume.pdf`, `/og.png`, `/favicon.svg`, `/robots.txt` | none | `public/` | static files |

Any other method on `/api/hire` (`GET`, `PUT`, `DELETE`) is unhandled and
returns a 404 — the `.post.ts` suffix scopes the handler to `POST`.

## Validation and error conventions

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
