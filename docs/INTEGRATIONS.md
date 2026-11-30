# docs/INTEGRATIONS.md

## Summary

The application integrates with **two** external things. One is cosmetic, one is
optional and user-configured. Both degrade gracefully.

| Integration | Kind | Required | Configured by |
| --- | --- | --- | --- |
| Google Fonts | CSS stylesheet `<link>` | no | `nuxt.config.ts` |
| Contact webhook | outbound HTTP POST | no | `NUXT_CONTACT_WEBHOOK_URL` |

## What is explicitly NOT integrated

Checked against `package.json` (zero runtime dependencies), the whole `server/`
tree and every component. None of the following exists anywhere in this
codebase:

- **No payment gateway.** No Stripe, PayPal, Paddle, LemonSqueezy or any
  billing code. No prices, no checkout, nothing to buy.
- **No email service.** No SendGrid, Resend, Postmark, Mailgun, SES, SMTP
  client or Nodemailer. The app never sends an email. `mailto:` links hand off
  to the visitor's own mail client; that is not an integration.
- **No authentication provider.** No Auth0, Clerk, Supabase Auth, NextAuth,
  OAuth client, OIDC, SAML or social login. See [SECURITY.md](SECURITY.md).
- **No analytics or tracking.** No Google Analytics, Plausible, Fathom,
  PostHog, Umami, Sentry, LogRocket, Hotjar or any pixel. No cookies are set by
  this application.
- **No CMS or headless backend.** Content is a TypeScript module,
  `data/cv.ts`.
- **No database or cache service.** See [../DATABASE.md](../DATABASE.md).
- **No CDN SDK, no image service, no search service, no queue.**
- **No inbound webhooks.** The only route is `POST /api/hire`, which is the
  site's own form posting to its own server — not a webhook receiver. Nothing
  calls into this application from outside.
- **No AI/LLM API, no feature flags, no A/B testing.**

`data/cv.ts` mentions Gin, GORM, PostgreSQL, gomail/SMTP, JWT, argon2id,
Postman, Trello, FileZilla, PuTTY and GitLab. Those are **CV content** — tools
and libraries the author has used in other jobs. They are not dependencies of
this site. `bootSequence` prints `go: downloading github.com/gin-gonic/gin
v1.10.0` and friends; nothing is downloaded. Future agents must not document
these as integrations.

## 1. Google Fonts

**Type**: third-party stylesheet, loaded by the browser.
**Required**: no.
**Configured in**: `nuxt.config.ts:10-19`.

```ts
link: [
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:ital,wght@0,400;0,700;1,400&family=Inter:wght@400;500;600;700&display=swap',
  },
]
```

Two families, loaded globally on every page:

| Family | Weights / styles | Used for |
| --- | --- | --- |
| JetBrains Mono | 400, 700, 400 italic | the terminal, all `font-mono` text |
| Inter | 400, 500, 600, 700 | GUI mode prose (`font-sans` on the `GuiCv` root) |

**Failure behaviour**: if the request is blocked or the visitor is offline, the
browser falls through the stacks declared in `tailwind.config.js`:

```js
mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
```

Layout holds; the aesthetic changes. `display=swap` means text renders in the
fallback immediately rather than being invisible while fonts load.

One thing to know: the terminal caret is positioned with
`left: ${input.length}ch` (`TerminalShell.vue:183`), so **a non-monospace
fallback would misalign the caret**. The fallback chain is all monospace, so
this only bites if someone edits it. There is also a latent bug in the `body`
rule in `assets/css/main.css` that makes the fallback the *effective* font —
see [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

**Privacy**: this is the only third-party request the site makes, and it
discloses each visitor's IP and user-agent to Google. For a GDPR-sensitive
audience, self-hosting the two families (or `@nuxt/fonts`) would remove the
request entirely. Noted in [SECURITY.md](SECURITY.md) as a recommendation.

## 2. Contact webhook

**Type**: outbound HTTP POST, server-side.
**Required**: no. Unset by default.
**Configured by**: `NUXT_CONTACT_WEBHOOK_URL` → `runtimeConfig.contactWebhookUrl`.
**Implemented in**: `server/api/hire.post.ts:33-45`.

The endpoint is provider-agnostic by design. `.env.example` and the source
comment name the intended targets:

> Slack, Discord, Zapier, Formspree…

Nothing is provider-specific in the code; the payload is simply shaped so a
Slack-style incoming webhook finds a usable `text` field at the top level:

```ts
await $fetch(webhook, {
  method: 'POST',
  body: {
    text: `New hire enquiry from ${name} <${email}>${company ? ` @ ${company}` : ''}\n\n${message}`,
    ...payload,   // { name, email, company, message, at }
  },
})
```

| Provider | Works as-is? | Note |
| --- | --- | --- |
| Slack incoming webhook | yes | reads `text`; the extra fields are ignored |
| Discord webhook | partly — **not verified** | Discord expects `content`, not `text`. The POST will likely be rejected with a 400. Mapping would need a code change. |
| Zapier catch hook | yes | accepts arbitrary JSON |
| Formspree / generic form endpoint | likely | accepts arbitrary JSON; field names may need mapping |
| Microsoft Teams | **not verified** | expects its own card schema |

Only Slack's shape is actually matched by the current body. Treat the others as
"point it there and test it", and record what you find here.

**Failure behaviour**: the `await $fetch` is **not** wrapped in `try/catch`. A
rejection propagates and Nitro returns a 500, so the visitor sees the error
state and the submission is lost — the `console.info` fallback only runs in the
`else` branch. Logged in [KNOWN_ISSUES.md](KNOWN_ISSUES.md) and
[SECURITY.md](SECURITY.md) with the one-line fix.

**When unset** (the default): `console.info('[hire] submission received', payload)`.
Submissions reach the server log and nowhere else. Note that this puts visitor
PII into log storage — see [SECURITY.md](SECURITY.md).

**Secret handling**: the URL is a credential (anyone holding a Slack incoming
webhook URL can post to that channel). It lives under `runtimeConfig`, not
`runtimeConfig.public`, so it is never shipped to the browser. Set it in the
host's environment, never in a committed file. `.env` is gitignored.

## Static assets served by this app

Not integrations, but worth listing since they are external files the UI depends
on:

| Path | Referenced from | Purpose |
| --- | --- | --- |
| `public/resume.pdf` | `socials` (`key: 'resume'`) in `data/cv.ts` | the downloadable CV. Nothing type-checks that it exists. |
| `public/og.png` | `seo.image` → OG and Twitter card tags | link preview image |
| `public/favicon.svg` | `nuxt.config.ts` head link | tab icon |
| `public/robots.txt` | crawlers | `Allow: /`, no `Sitemap:` directive |
| `CV_RAJDEEP.pdf` | nothing in code | the source document the content was transcribed from; duplicated as `public/resume.pdf` |

## Hosting platform

Not an application integration, but part of the surface. `netlify.toml` is
committed, and Nitro auto-selects its `netlify` preset when `NETLIFY` is set in
the environment. Which host the live `rdsarkar.com` actually uses is **not
verified** from this repository. See [../DEPLOYMENT.md](../DEPLOYMENT.md).

## Adding an integration

1. Prefer a server-side call in `server/api/` over a client-side one, so keys
   stay out of the browser bundle.
2. Add the variable to `runtimeConfig` in `nuxt.config.ts` — **not** under
   `public` unless it genuinely must reach the client.
3. Add the name, with no value, to `.env.example`.
4. Wrap the outbound call in `try/catch` and give the visitor a fallback. The
   existing `mailto:` degradation in `HireModal.vue` is the pattern.
5. Document it here, in [../ENVIRONMENT.md](../ENVIRONMENT.md) and, if it
   changes a contract, in [../API.md](../API.md).
6. Avoid adding a runtime dependency for it if `$fetch` will do — the project
   currently has none, and that is deliberate
   ([../DECISIONS.md](../DECISIONS.md)).
