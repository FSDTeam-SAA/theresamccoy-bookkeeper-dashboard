# The Bookkeepers Marketplace: Bookkeeper Dashboard

The bookkeeper portal. Bookkeepers apply, take the skills assessment and training,
manage their profile and AI-generated CV, respond to interview requests, sign
contracts, message clients and track their engagements and reviews.

It is one of four apps that share the NestJS API (`theresamccoy_backend_nestjs`):

| App                                 | Folder                              | Port     | Who it is for |
| ----------------------------------- | ----------------------------------- | -------- | ------------- |
| Public website                      | `theresamccoy-website`              | 3000     | everyone      |
| Business-owner dashboard            | `theresa-business-owner-dashboard`  | 3001     | `business`    |
| **Bookkeeper dashboard (this app)** | `theresamccoy-bookkeeper-dashboard` | **3002** | `bookkeeper`  |
| Admin dashboard                     | `theresamccoy-admin-dashboard`      | 3003     | `admin`       |
| API (`/api/v1`)                     | `theresamccoy_backend_nestjs`       | 5001     |               |

Only accounts with the `bookkeeper` role can sign in. Other roles are sent back to the
login page with `?error=AccessDenied`.

Built with **Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, NextAuth 4,
TanStack Query, React Hook Form + Zod, Zustand**.

---

## Getting started

### Requirements

- **Node.js 22.22.x** and **npm 10.9.x** (`nvm use` reads `.nvmrc`). `.npmrc` sets
  `engine-strict=true`, so installs fail on other Node versions on purpose.
- The **API running** on `NEXT_PUBLIC_API_URL` (see the backend README), with
  `http://localhost:3002` in its `CORS_ORIGIN`.

### Install and run

```bash
nvm use                          # Node 22.22.2
npm ci                           # lifecycle scripts are disabled by .npmrc
cp example.env.local .env.local  # then fill in NEXTAUTH_SECRET (see below)
npm run dev                      # http://localhost:3002
```

Generate the session secret with `openssl rand -hex 32`. Use `localhost` everywhere
(not `127.0.0.1`), because the API's refresh cookie is host-specific.

To try it: sign up as a **bookkeeper** on the website (or `/signup` here), enter the
6-digit email code (in development it is printed in the API's log when SMTP is not
configured), then sign in.

> `npm run build && npm start` runs in **production mode**, which requires an HTTPS API
> URL and secure cookies. Use `npm run dev` for local work over plain HTTP.

### Environment variables

| Variable                                                                                                     | Purpose                                                                                              |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL`                                                                                        | API base including `/api/v1`, e.g. `http://localhost:5001/api/v1`. HTTPS in production.              |
| `NEXTAUTH_SECRET`                                                                                            | Unique random secret per environment.                                                                |
| `NEXTAUTH_URL`                                                                                               | This app's URL (`http://localhost:3002`).                                                            |
| `NEXT_PUBLIC_WEBSITE_URL`                                                                                    | Public website (used for "back to training" links).                                                  |
| `NEXT_PUBLIC_OWNER_DASHBOARD_URL`, `NEXT_PUBLIC_BOOKKEEPER_DASHBOARD_URL`, `NEXT_PUBLIC_ADMIN_DASHBOARD_URL` | Where each role is sent after signing up.                                                            |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`                                                                             | reCAPTCHA v3 site key, used when submitting the application. Empty locally; required in production.  |
| `NEXT_PUBLIC_MEDIA_URL`                                                                                      | Origin that serves uploaded photos (the API's `AWS_PUBLIC_BASE_URL`), so `next/image` may load them. |

---

## Scripts

| Command                                          | Description                                 |
| ------------------------------------------------ | ------------------------------------------- |
| `npm run dev`                                    | Dev server on port 3002 (webpack)           |
| `npm run build`                                  | Production build                            |
| `npm start`                                      | Serve the production build on port 3002     |
| `npm run lint`                                   | ESLint                                      |
| `npm run type-check`                             | `tsc --noEmit`                              |
| `npm test` / `npm run test:watch`                | Jest + Testing Library                      |
| `npm run commit`                                 | Guided Conventional Commit (Commitizen)     |
| `npm run security:audit` / `security:signatures` | Dependency audit / registry signature check |

Before opening a PR: `npm run lint && npm run type-check && npm test && npm run build`.

---

## Status: what is connected to the API

The API integration is being rolled out screen by screen, following the bookkeeper
journey. **Screens marked "mock" still show sample data from `features/*/constants.ts`
and keep state in browser localStorage**; they are replaced in the order below.

| Area                                                  | Route                                           | Status   | API                                                                                                                                                                      |
| ----------------------------------------------------- | ----------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sign up, login, email verification, password recovery | `/signup`, `/login`, `/verify-email`, …         | **Live** | `POST /auth/*`                                                                                                                                                           |
| Settings (name, phone, password)                      | `/dashboard/settings`                           | **Live** | `GET/PUT /user/profile`, `PATCH /bookkeeper/profile/me`, `POST /auth/change-password`                                                                                    |
| Notifications bell                                    | dashboard header                                | **Live** | `GET /notifications`, `…/unread-count`, `PATCH …/read`, `…/read-all`                                                                                                     |
| Application (5-step wizard)                           | `/apply`                                        | **Live** | `POST /bookkeeper`, `POST /bookkeeper/:id/{experience,skills,assessment,availability}`, `PATCH /bookkeeper/profile/me`, `POST /bookkeeper/profile/me/application/submit` |
| Application status + quick apply form                 | `/dashboard/application/submissions`, `…/new`   | **Live** | `GET /bookkeeper/profile/me`, `PATCH /bookkeeper/profile/me` (multipart), `POST …/application/submit`                                                                    |
| Documents vault (upload, versions, download, delete)   | `/dashboard/documents`                          | **Live** | `GET/POST /documents`, `POST /documents/:id/versions`, `GET /documents/:id/download` (blob), `DELETE /documents/:id`. Needs S3 configured to upload. |
| Profile, documents and AI CV                          | `/dashboard/profile`, `/dashboard/profile/edit` | **Live** | `GET/PATCH /bookkeeper/profile/me`, `POST …/cv/generate`, `POST …/cv/refine`                                                                                             |
| Skills assessment (hub + form runner)                 | `/dashboard/application`, `…/assessments/[formId]` | **Live** | `GET /applications/forms/published`, `GET /applications/form/:id`, `GET /applications/my/:id`, `POST /applications/save` (autosave), `PATCH /applications/:id/submit` (AI score) |
| Courses, lessons, quizzes, notes, assignments         | `/dashboard/courses/…` (`[slug]` = course id)   | **Live** | `GET /course/my/all`, `/my/overview`, `GET /course` (browse), `POST /course/:id/enroll`, lesson `complete`, quiz `submit`, `quiz-attempts/me`, lesson `note` (GET/PUT), assignment upload, `submissions/me` |
| Certificates, badges, PDF download                    | `/dashboard/certificates`, `…/[id]`             | **Live** | `GET /certificate`, `/certificate/:id`, `/certificate/:id/pdf`, `/certificate/badges/me` (auto-issued on course completion) |
| Certificates                                          | `/dashboard/certificates`                       | Mock     | `GET /certificate`                                                                                                                                                       |
| Interview requests, contracts, meetings               | `/dashboard/requests`, `…/contracts[/id]`, `…/meetings` | **Live** | `GET /request/my-requests`, `PATCH /request/accept|reject/:id`, `GET /meeting-schedule/my-schedules`, `PATCH …/:id/status`, `GET /engagement[/:id]`, `POST /engagement/:id/sign|decline` (typed signature; DocuSign pending) |
| Engagements / projects (milestones, deliverables)    | `/dashboard/engagement`, `…/[id]`               | **Live** | `GET /engagement[/:id]`, `PATCH /engagement/:id/milestones/:mid` (status), `/documents?engagementId=` |
| Engagements                                           | `/dashboard/engagement`                         | Mock     | `GET /engagement`                                                                                                                                                        |
| Messages                                              | `/dashboard/messages`                           | Mock     | `/engagement/:id/messages`, `/support/me`                                                                                                                                |
| Reviews                                               | `/dashboard/reviews`                            | Mock     | `GET /reviews/me`                                                                                                                                                        |
| Dashboard overview                                    | `/dashboard`                                    | Mock     | `GET /dashboard/bookkeeper`                                                                                                                                              |

The full endpoint reference is the backend's `FRONTEND_INTEGRATION_GUIDE.md`.

### The application wizard (`/apply`)

- Each **Next** saves that step to the API; the draft is **not** kept in localStorage.
  Reopening `/apply` resumes at the first step with no saved data. Someone who has
  already applied is sent to the status page; a rejected applicant can start over.
- `src/features/onboarding/mappers.ts` is the **only** place the API's misspelled field
  names appear (`resentEmployer`, `quiceBooksOnline`, `engagmentType`, …). Keep them
  exactly as the API spells them: unknown fields are silently dropped.
- The API requires `skills`, `yearsOfExperience` and `educationalQualification` to
  submit, so the Experience step has an extra required **Highest level of education**
  field, the core skills become `skills`, and the experience range becomes a number.
- A newly chosen resume is uploaded on the Assessment step. This needs S3 to be
  configured on the API (`AWS_BUCKET_NAME` …), otherwise the API returns
  "AWS S3 is not configured".
- The assessment step's "I have completed the assessment" box is still a
  self-declaration; the real assessments live under Application.
- Assessments are rendered from the admin-built form (text, textarea, number,
  select, radio, checkbox, sub-questions, tables). The suggested duration is
  informational: the API does not enforce a timer or record integrity events yet.
  A submitted assessment cannot be retaken; the next one unlocks once an admin
  approves it.
- **Documents are PDF only.** The API rejects Word files, so resumes, cover letters,
  certificates and portfolio files are limited to PDF.

### Profile and documents

- Every profile section saves independently with `PATCH /bookkeeper/profile/me`
  (multipart). Name, phone and photo also update the account.
- **Email is read-only.** The API deliberately never changes the sign-in email from a
  profile edit.
- Certificates and portfolio items keep their saved documents when a section is saved.
  A newly chosen PDF is matched to its item with `uploadIndex`, so adding one file never
  re-attaches files to other items.
- **AI CV** (`/dashboard/profile`): "Generate my CV" and "Refine with AI" (any section,
  with an instruction). Calls take up to ~45 s (the client allows 60 s). If the AI says
  the profile is incomplete, its reason is shown. Regenerating asks first, because it
  discards refinements.

---

## How it works

- **Authentication.** NextAuth credentials against `POST /auth/login`. The API's refresh
  token is captured server-side and kept inside NextAuth's encrypted cookie (never in the
  browser-readable session); `src/lib/backend-session.ts` renews the access token before
  it expires and ends the session if the refresh is rejected. An unverified email is
  routed to the code screen. Cookies are named per app (`tbm-bookkeeper.*`) so the four
  apps don't overwrite each other's sessions on `localhost`.
- **API calls.** `src/lib/api.ts` (axios) attaches the bearer token and refuses any other
  origin. `src/lib/http.ts` unwraps the response envelope and provides error helpers,
  `toFormData` for multipart bodies, and the 60 s AI timeout constant.
  `src/lib/query-keys.ts` holds the TanStack Query keys; `src/lib/query-client.ts` the
  shared defaults (30 s freshness; no retry on 4xx).
- **Moving a screen off mock data.** Add `api.ts` (hooks) and `types` to the feature,
  delete its mock constants and zustand `persist` store, and add the old localStorage
  key to `MIGRATED_LEGACY_KEYS` in `src/lib/legacy-storage.ts` so stale data is cleared
  from browsers. Every screen needs loading, empty and error states.
- **Security headers.** `src/proxy.ts` protects `/dashboard*` and `/apply*` (bookkeeper
  role only) and sets a per-request CSP nonce. See [SECURITY.md](SECURITY.md).

---

## Project structure

```
src/
├── app/
│   ├── (auth)/                 # login, signup, verify-email, password recovery
│   ├── (onboarding)/apply      # application wizard (no sidebar)
│   ├── (dashboard)/dashboard/… # portal routes (shell + sidebar)
│   └── api/auth/[...nextauth]  # NextAuth route (bookkeeper role only)
├── components/                 # layout/, shared/ (avatar …), ui/ (shadcn/Radix)
├── features/<feature>/         # api.ts (hooks), components/, types, tests
│   └── account, auth, onboarding, settings, notifications   ← API-backed
│       overview, profile, applications, assessments, courses, certificates,
│       interviews, engagement, messages, reviews              ← still mock
├── lib/                        # api, http, backend-session, recaptcha, query-keys, legacy-storage
├── store/                      # remaining mock-era zustand stores
├── types/                      # next-auth typings, domain.ts (API shapes)
└── proxy.ts                    # route protection + CSP
```

---

## Conventions

- **Commits** follow Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`,
  `chore:`, `security:` …), enforced by Commitlint. Husky runs lint-staged on commit;
  `npm run prepare` installs the hooks explicitly (install scripts are disabled).
- **Tests:** Jest + Testing Library. Feature tests sit next to their code; security and
  helper tests are in `src/tests/`.
- **Dependencies:** frozen lockfile (`npm ci`); run `npm run security:audit` and
  `npm run security:signatures` before releases.
