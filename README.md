# ElevateDev — Internship & Training Platform

> **up leveling your tech career** — Mentor-led virtual internships, hands-on training courses, and verified, real-world outcomes that hiring teams trust.

ElevateDev is a full-stack web platform (a Decodelab-style clone) that pairs learners worldwide with structured **internship tracks** and **training courses**, mentor check-ins, live projects, and verifiable credentials (certificates, offer letters, letters of recommendation, invoices).

The public site is a **static, SEO-friendly frontend** (Tailwind CSS) that loads its catalog **live from the database** via `/api/catalogs`, with a hardcoded fallback for offline/static hosting. A Node/Express backend powers authentication, applications, the intern portal, and a login-gated **Admin Portal**.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Repository Structure](#repository-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [1. Configure environment](#1-configure-environment)
  - [2. Install dependencies](#2-install-dependencies)
  - [3. Initialize & seed the database](#3-initialize--seed-the-database)
  - [4. Rebuild styles (optional)](#4-rebuild-styles-optional)
  - [5. Run the server](#5-run-the-server)
- [Public Pages](#public-pages)
- [Admin Portal](#admin-portal)
  - [Promoting an admin](#promoting-an-admin)
  - [Managing tracks & courses](#managing-tracks--courses)
- [API Reference](#api-reference)
- [Database Schema](#database-schema)
- [Scripts](#scripts)
- [Deployment Notes](#deployment-notes)
- [Security Notes](#security-notes)

---

## Features

**For learners (public site)**
- Browse **internship tracks** and **training courses** grouped by category
- Track/course cards render **live from the database** (`GET /api/catalogs`) with a static fallback
- Apply to internships or training programs
- Verify certificates online by student ID
- Contact form and a guest chat widget

**For interns (intern portal)**
- Personal dashboard with progress, milestones, and checkpoints
- Chat/messaging with mentors (text + images)
- Download **offer letter**, **certificate**, **letter of recommendation (LOR)**, and **invoice** PDFs (generated with PDFKit)

**For admins / mentors (Admin Portal)**
- Login-gated dashboard at `/admin` (visible to admins only)
- **Overview stats** — active tracks/courses, total interns, pending applications
- Full **CRUD for internship tracks and courses** (add / edit / hide / delete)
  - Deleting a record that is still referenced soft-hides it (`is_active = false`)
  - Changes appear on the public site instantly (no rebuild)
- Manage applications, interns, checkpoints, notes, announcements, resources, messages, and contact inquiries

**Platform plumbing**
- Auth via **NeonAuth** (managed Better Auth) with JWT/JWKS verification
- Role-based access: `student`, `mentor`, `admin`
- PDF generation for official documents
- Server-generated PDFs served from `/api/files/...`

---

## Tech Stack

| Layer       | Technology |
|-------------|------------|
| Frontend    | Static HTML/CSS/JS, **Tailwind CSS 3** (`tailwindcss` CLI build) |
| Backend     | **Node.js + Express 4** (ESM) |
| Database    | **Neon Postgres** (`pg` pool, SSL) |
| Auth        | **NeonAuth** (managed Better Auth) — email/password sign-up/sign-in, session cookies, JWKS-verified JWTs |
| PDFs        | **PDFKit** |
| Security    | Helmet, cookie-parser, express-rate-limit, dotenv |
| Hosting     | Any static host for `public/` + Node host for `server/` |

---

## Repository Structure

```
.
├── public/                          # Static frontend (served by Express, deployable as-is)
│   ├── css/
│   │   ├── tailwind.css             # Generated build (see npm run build:css)
│   │   ├── style.css                # Site-wide custom styles (glass cards, hero, backgrounds)
│   │   ├── admin.css                # Admin portal styles
│   │   └── portal.css               # Intern portal styles
│   ├── js/
│   │   ├── app.js                   # Site logic: catalog loader, grids, verification, apply wiring
│   │   ├── admin.js                 # Admin Portal: auth gate, tabs, CRUD, modal, toast
│   │   ├── home.js                  # Home animations + Explore-section admin link injection
│   │   ├── page-router.js           # Smart link routing (.html / clean URLs / hash anchors)
│   │   ├── portal.js                # Intern portal logic
│   │   ├── verification.js          # Certificate verification logic
│   │   ├── apply-wiring.js          # Application form wiring
│   │   ├── chat-widget.js           # Guest chat widget
│   │   └── security.js              # Anti-dev-tools / copy protection (site-wide)
│   ├── images/                      # Static assets
│   └── *.html                       # index, internships, training, apply, login, register,
│                                    #   verification, intern-portal, admin, about, team,
│                                    #   contact, privacy, site.webmanifest
├── server/
│   ├── .env                         # Local config — GITIGNORED, never commit
│   ├── package.json
│   ├── data/                        # Generated PDFs — GITIGNORED
│   └── src/
│       ├── index.js                 # Express app: middleware, route mounting, static, fallbacks
│       ├── config/db.js             # pg Pool + query() helper
│       ├── middleware/auth.js       # Session/JWT auth, role guards
│       ├── routes/
│       │   ├── auth.js              # /api/auth (signup, signin, signout, me)
│       │   ├── admin.js             # /api/admin (stats, users, applications, interns, docs, catalog CRUD)
│       │   ├── applications.js      # /api/applications
│       │   ├── portal.js            # /api/portal (dashboard, messages, documents)
│       │   ├── verification.js      # /api/verify (certificate verification)
│       │   ├── contact.js           # /api/contact
│       │   └── chat.js              # /api/chat (guest chat widget)
│       ├── services/
│       │   ├── neonAuth.js          # NeonAuth API client (sign-up/in/out, sessions, password reset)
│       │   └── pdf.js               # PDFKit generators (offer letter, certificate, LOR, invoice)
│       └── db/
│           ├── schema.sql           # Full database schema
│           ├── init.js              # Apply schema (npm run db:init)
│           ├── seed.js              # Seed tracks + courses (npm run db:seed)
│           ├── promote-admin.js     # Promote a user to admin (npm run db:admin)
│           └── tests/               # Dev/test scripts (connection, API, flows)
├── tailwind.config.js               # Tailwind content scan + theme overrides
├── tailwind.src.css                 # Tailwind input source
└── package.json                     # Root scripts (Tailwind build)
```

---

## Getting Started

### Prerequisites

- **Node.js 18+** (uses native `fetch`)
- A **Neon Postgres** database (free tier works)
- A **NeonAuth** instance configured with your Neon project (email/password auth enabled)

### 1. Configure environment

Create `server/.env` (already present locally; it is gitignored). Required variables:

```env
# --- Database (Neon PostgreSQL) ---
DATABASE_URL=postgresql://user:password@your-azure-endpoint.neon.tech/neondb?sslmode=require

# --- NeonAuth (Managed Better Auth) ---
NEON_AUTH_URL=https://<project>.neonauth.<region>.aws.neon.tech/<db>/auth
NEON_AUTH_JWKS_URL=https://<project>.neonauth.<region>.aws.neon.tech/<db>/auth/.well-known/jwks.json
NEON_AUTH_ORIGIN=https://<project>.neonauth.<region>.aws.neon.tech

# --- App ---
PORT=3000
APP_ORIGIN=http://localhost:3000

# --- Session signing secret (change in production!) ---
SESSION_SECRET=change-me-to-a-long-random-string

# --- Email (Nodemailer SMTP; optional) ---
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
EMAIL_FROM="ElevateDev <no-reply@elevatedev.pk>"

# --- Optional ---
DEBUG=0
```

> The NeonAuth API also accepts a client API key if your instance uses one — see `server/src/services/neonAuth.js`.

### 2. Install dependencies

```bash
# Backend
cd server
npm install

# Frontend tooling (Tailwind CLI) — run from repo root
cd ..
npm install
```

### 3. Initialize & seed the database

```bash
cd server

# Apply the schema (idempotent)
npm run db:init

# Seed internship tracks + training courses
npm run db:seed
```

### 4. Rebuild styles (optional)

Any new Tailwind utility classes used in `public/**` must be compiled:

```bash
npm run build:css
```

### 5. Run the server

```bash
cd server
npm start        # or: npm run dev (auto-restart on changes)
```

Open **http://localhost:3000**.

---

## Public Pages

| Route | Page | Notes |
|-------|------|-------|
| `/` | Home | Hero, internship + training sections, Explore-section footer |
| `/internships.html` | Internships | Track cards rendered from `/api/catalogs` (fallback: hardcoded) |
| `/training.html` | Training Courses | Course cards rendered from `/api/catalogs` (fallback: hardcoded) |
| `/apply.html` | Apply | Application form (`?type=internship` / `?type=training`) |
| `/login.html`, `/register.html` | Auth | NeonAuth email/password |
| `/verification.html` | Verify | Certificate verification |
| `/intern-portal.html` | Intern Portal | Dashboard, messages, documents |
| `/admin` | Admin Portal | Login-gated dashboard (admin-only) |
| `/about.html`, `/team.html`, `/contact.html`, `/privacy.html` | Company pages | |

Clean URLs (`/internships`, `/login`, `/admin`, ...) are served by the Express SPA fallback for the known pages.

---

## Admin Portal

The **Admin Portal** lives at `/admin` (`public/admin.html`).

- It is linked from the **Explore** section of the footer on the public site (opens in a new tab).
- Visiting it while logged out shows a **sign-in form**; after signing in, the dashboard appears on that page.
- Non-admin accounts see an **Access Restricted** screen.
- The dashboard has three tabs: **Overview**, **Internship Tracks**, and **Training Courses**, plus add/edit/delete via a modal form.

### Promoting an admin

All signups default to `role = 'student'`. Promote a user to admin with:

```bash
cd server
npm run db:admin -- admin@elevatedev.pk
```

The user must have signed up (or signed in) once so their `neon_auth` / `users` record exists. After promotion, sign in and the portal unlocks.

### Managing tracks & courses

- **Internship Tracks** → drives the cards on `/internships.html` (`GET /api/catalogs`).
- **Training Courses** → drives the cards on `/training.html`.

Fields: `title`, `category`, `description`, `image` (URL), `is_active` (visible on site). Courses additionally have `duration_weeks`, `price_pkr`, and `original_price_pkr`.

- Deleting a track/course that is **not** referenced removes it.
- Deleting one that **is** referenced (e.g. by an application) soft-hides it (`is_active = false`) so historical records stay intact.

---

## API Reference

All JSON APIs are mounted under `/api`.

### Auth — `auth.js`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/signup` | — | Create account `{ name, email, password }` |
| POST | `/api/auth/signin` | — | Sign in `{ email, password }` → sets session cookie |
| POST | `/api/auth/signout` | required | Clears session |
| GET | `/api/auth/me` | required | Current user `{ id, authId, email, name, role }` |

### Catalog (public)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/catalogs` | — | Active tracks + courses: `{ tracks, courses }` |
| GET | `/api/health` | — | Health check |

### Admin — `admin.js` (admin + mentor, unless noted)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/admin/stats` | admin/mentor | Overview counters |
| GET | `/api/admin/users` | admin/mentor | User list (search) |
| GET | `/api/admin/applications` | admin/mentor | Applications |
| POST | `/api/admin/applications/:id/decide` | admin/mentor | Approve/reject → creates intern + projects |
| GET | `/api/admin/interns` · `/api/admin/interns/:id` | admin/mentor | Intern list / detail |
| POST | `/api/admin/interns/:id/checkpoint` · `/notes` | admin/mentor | Update checkpoint / add note |
| POST | `/api/admin/announcements` · `/resources` | admin/mentor | Create announcement / resource |
| GET | `/api/admin/contact-messages` | admin/mentor | Contact form messages |
| GET/POST | `/api/admin/messages`, `/guest-messages` | admin/mentor | Messaging |
| POST | `/api/admin/interns/:id/offer-letter` · `/certificate` · `/lor` · `/invoice` | admin/mentor | Issue PDF documents |
| **GET/POST** | `/api/admin/tracks` · `/api/admin/tracks/:id` (PUT/DELETE) | **admin only** | **Internship track CRUD** |
| **GET/POST** | `/api/admin/courses` · `/api/admin/courses/:id` (PUT/DELETE) | **admin only** | **Training course CRUD** |

### Applications — `applications.js`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/applications` | required | Submit application `{ type, track_id/course_id, ... }` |
| GET | `/api/applications/mine` | required | Current user's applications |

### Portal — `portal.js`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/portal/dashboard` · `/intern` | required | Dashboard / intern profile |
| GET/POST | `/api/portal/messages` · `/read` | required | Intern↔mentor chat |
| GET | `/api/portal/certificate` · `/offer-letter` · `/lor` · `/invoice` | required | Download PDF documents |

### Verification — `verification.js`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/verify/?student_id=...` | — | Verify a certificate by student ID |
| GET | `/api/verify/certificate?student_id=...` | — | Download the certificate PDF |

### Contact & Chat
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/contact` | — | Contact form |
| POST | `/api/chat/onboard` · `/send` | — | Guest chat |
| GET | `/api/chat/messages` · POST `/read` · `/ping` | — | Guest chat polling |

### Files
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/files/:name` | Generated PDFs (offer letter, certificate, LOR, invoice) |

---

## Database Schema

All tables live in the public schema; auth users are referenced from `neon_auth.user`.

| Table | Purpose |
|-------|---------|
| `users` | App users with `role` (`student`/`mentor`/`admin`), profile, `status` |
| `internship_tracks` | Internship programs (title, slug, category, description, image, `is_active`) |
| `courses` | Training programs (+ `duration_weeks`, `price_pkr`, `original_price_pkr`) |
| `applications` | Internship/training applications (`pending`/`approved`/`rejected`) |
| `interns` | Accepted interns — cohorts, milestones, document statuses, verification links |
| `intern_projects` | 4 project milestones per intern (locked → submitted → approved) |
| `intern_checkpoints` | Checklist items per intern |
| `certificates` / `offer_letters` / `lor_documents` | Issued PDF documents (with `certificate_id` for verification) |
| `announcements` / `resources` / `mentor_notes` | Mentor/admin content |
| `messages` / `guest_messages` | Intern-mentor chat + guest widget chat |
| `contact_messages` | Contact form submissions |
| `site_settings` | Key/value site config |

---

## Scripts

### Root (frontend tooling)
| Command | Description |
|---------|-------------|
| `npm run build:css` | Rebuild `public/css/tailwind.css` from `public/**` sources |

### Server (`cd server`)
| Command | Description |
|---------|-------------|
| `npm start` | Run the server |
| `npm run dev` | Run with auto-restart (`node --watch`) |
| `npm run db:init` | Apply `schema.sql` |
| `npm run db:seed` | Seed internship tracks + training courses (idempotent) |
| `npm run db:admin -- <email>` | Promote a user to admin |

---

## Deployment Notes

1. **Frontend**: `public/` is fully static. Deploy to any static host (Netlify, Vercel, GitHub Pages) — catalog cards fall back to hardcoded data when `/api/catalogs` is unreachable.
2. **Backend**: deploy `server/` to a Node host (Render, Railway, Fly.io, a VPS). Set `NODE_ENV=production` and `APP_ORIGIN` to the deployed origin (this also enables `secure` cookies).
3. **Database**: create a Neon project, run `npm run db:init` then `npm run db:seed`, and set `DATABASE_URL` on the host.
4. **Auth**: point `NEON_AUTH_URL` / `NEON_AUTH_JWKS_URL` / `NEON_AUTH_ORIGIN` at your NeonAuth instance and allow your app origin there.
5. **Email**: configure SMTP vars if you want transactional email.
6. **Admin**: after launch, run `npm run db:admin -- <email>` to promote the first admin, then use the Admin Portal to manage content.

---

## Security Notes

- `server/.env` and `server/data/` are **gitignored** — never commit secrets.
- Passwords never touch the app: NeonAuth handles sign-up/sign-in; the app only stores an `auth_id` reference.
- Session is a signed, httpOnly, sameSite cookie (`edev_session`); API access is verified against NeonAuth JWKS.
- Admin content endpoints (`/api/admin/tracks`, `/api/admin/courses`) are **admin-only** via `requireRole('admin')`.
- `/admin` is hidden from search engines (`noindex`) and gates access client- and server-side.
- Rate limits apply on contact/chat/verification endpoints.
- Change `SESSION_SECRET` in production.

---

## License

Private project. All rights reserved.
