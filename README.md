# ElevateDev — Virtual Internship Platform

> **Up leveling your tech career** — Structured virtual internships, real-world project milestones, verified certificates, and a full-featured Admin & Intern Portal.

ElevateDev is a full-stack web platform backed by **Node.js / Express**, **Neon Postgres**, and **NeonAuth**. The public site loads internship courses, Top Picks, site content, and payment methods **live from PostgreSQL** via `/api/catalogs` and `/api/pages`, while a login-gated **Admin Portal** and approval-gated **Intern Portal** manage the complete lifecycle from application and payment verification to offer letters and verified certificates.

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
- [Application & Approval Flow](#application--approval-flow)
- [Admin Portal](#admin-portal)
  - [Promoting an admin](#promoting-an-admin)
  - [Managing Internship Courses & Top Picks](#managing-internship-courses--top-picks)
- [API Reference](#api-reference)
- [Database Schema](#database-schema)
- [Scripts](#scripts)
- [Deployment Notes](#deployment-notes)
- [Security Notes](#security-notes)

---

## Features

**For learners (public site)**
- Browse **Internship Courses** grouped by category (`GET /api/catalogs`) and **Top Picks** on the Home page (curated by admins via star toggle)
- Inspect detailed course overviews and apply directly to any selected track
- **Guided Application & Payment Proof flow**: view course price (`price_pkr`) and admin-configured payment methods, upload a payment screenshot, and create/verify an applicant account in one step
- Verify certificates online by Certificate / Student ID (`/verification.html`)
- Contact form and real-time Support Chat widget

**For interns (Intern Portal — approval-gated)**
- Locked until an admin approves the applicant's payment and application
- Personal dashboard with progress tracker, weekly project milestones, and checkpoints
- Direct chat with Support/Admin (text + image attachments)
- Download server-generated **Offer Letter**, **Certificate**, **Letter of Recommendation (LOR)**, and **Invoice** PDFs (PDFKit)

**For admins (Admin Portal — `admin` role only)**
- Login-gated, mobile-responsive dashboard at `/admin` with unified top-right profile + mobile navigation menu
- **Dashboard**: live KPI cards, 7-day signup/application trend chart, application status breakdown donut, catalog category bars, and recent applications feed
- **Internship Courses**: full CRUD with per-course **Price (PKR)**, **Top Pick** star toggle (controls what shows in Home **Top Picks**), active/hidden status, and safe soft-hiding when referenced
- **Applications**: live pending badge, status filters, full-size **Payment Screenshot** lightbox viewer, and one-click **Approve** / **Reject** (approval auto-creates the intern record, Student ID, projects, and Offer Letter PDF)
- **Users**: search, role/status filters (`student` / `admin`), enable/disable accounts, and CSV export
- **Verifications**: issue, edit, approve, revoke, delete, and live-test certificates
- **Chat**: unified real-time inbox for **Support Guests** and **Interns** with mobile master–detail navigation
- **Site Settings**: live CMS editors for **Home Page** (Outcomes, Perspective, Testimonials, FAQs), **About Us**, **Our Team**, **Contact Us**, **Privacy Policy**, and **Payment Details** (configurable payment methods & instructions)

**Platform plumbing**
- Authentication via **NeonAuth** (managed Better Auth) with session cookies and JWKS-verified JWTs
- Role-based access control: `student` and `admin`
- Server-side PDF generation (PDFKit) and payment/chat image storage served via `/api/files/...`

---

## Tech Stack

| Layer       | Technology |
|-------------|------------|
| Frontend    | Static HTML/CSS/JS, **Tailwind CSS 3** (`tailwindcss` CLI build), responsive mobile-first CSS |
| Backend     | **Node.js + Express 4** (ESM) |
| Database    | **Neon Postgres** (`pg` pool, SSL) |
| Auth        | **NeonAuth** (managed Better Auth) — email/password sign-up/sign-in, `httpOnly` session cookies, JWKS-verified JWTs |
| PDFs        | **PDFKit** |
| Security    | Helmet, cookie-parser, express-rate-limit, dotenv |
| Hosting     | Static host for `public/` + Node host for `server/` (or single Express deployment) |

---

## Repository Structure

```
.
├── public/                          # Static frontend (served by Express)
│   ├── css/
│   │   ├── tailwind.css             # Compiled Tailwind CSS build (npm run build:css)
│   │   ├── style.css                # Site-wide custom styles (glass cards, hero, responsive layouts)
│   │   ├── admin.css                # Admin Portal styles (desktop + mobile cards/chat/menu)
│   │   └── portal.css               # Intern Portal styles
│   ├── js/
│   │   ├── app.js                   # Catalog loader, Home Top Picks, info views, verification
│   │   ├── admin.js                 # Admin Portal: auth gate, analytics, tracks, applications, users, chat, CMS
│   │   ├── home.js                  # Home particle field, stat counters, footer admin link
│   │   ├── page-router.js           # Clean URL & hash navigation helper
│   │   ├── portal.js                # Intern Portal: approval-gated login, dashboard, chat, PDF downloads
│   │   ├── verification.js          # Certificate verification lookup
│   │   ├── apply-wiring.js          # Apply button routing
│   │   ├── chat-widget.js           # Public Support Chat widget
│   │   └── security.js              # Client-side hardening
│   ├── images/                      # Static assets & course cards
│   └── *.html                       # index, internships, apply, login, register,
│                                    #   verification, intern-portal, admin, about, team,
│                                    #   contact, privacy
├── server/
│   ├── .env                         # Local config — GITIGNORED, never commit
│   ├── package.json
│   ├── data/                        # Generated PDFs & uploaded payment/chat images — GITIGNORED
│   └── src/
│       ├── index.js                 # Express app: middleware, route mounting, /api/catalogs, /api/pages, static
│       ├── config/db.js             # pg Pool + query() helper
│       ├── middleware/auth.js       # Session/JWT auth & requireRole('admin') guards
│       ├── routes/
│       │   ├── auth.js              # /api/auth (signup, signin, signout, me)
│       │   ├── admin.js             # /api/admin (stats, tracks, applications, users, verifications, chat, pages)
│       │   ├── applications.js      # /api/applications (payment proof upload + applicant account creation)
│       │   ├── portal.js            # /api/portal (approval-gated dashboard, messages, PDFs)
│       │   ├── verification.js      # /api/verify (certificate verification & PDF)
│       │   ├── contact.js           # /api/contact
│       │   └── chat.js              # /api/chat (guest support chat)
│       ├── services/
│       │   ├── neonAuth.js          # NeonAuth API client
│       │   ├── pages.js             # Site Settings & Payment Details persistence (site_settings)
│       │   ├── verifications.js     # Certificate verification table & ID generator
│       │   └── pdf.js               # PDFKit generators (offer letter, certificate, LOR, invoice)
│       └── db/
│           ├── schema.sql           # Full PostgreSQL schema
│           ├── init.js              # Apply schema (npm run db:init)
│           ├── seed.js              # Seed initial internship courses (npm run db:seed)
│           ├── promote-admin.js     # Promote a user to admin (npm run db:admin)
│           └── tests/               # Dev/test scripts
├── tailwind.config.js               # Tailwind content scan + theme config
├── tailwind.src.css                 # Tailwind input source
└── package.json                     # Root scripts (Tailwind build)
```

---

## Getting Started

### Prerequisites

- **Node.js 18+** (uses native `fetch`)
- A **Neon Postgres** database
- A **NeonAuth** instance configured with email/password authentication

### 1. Configure environment

Create `server/.env` (gitignored):

```env
# --- Database (Neon PostgreSQL) ---
DATABASE_URL=postgresql://user:password@your-endpoint.neon.tech/neondb?sslmode=require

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
```

### 2. Install dependencies

```bash
# Backend
cd server
npm install

# Frontend tooling (Tailwind CLI) — from repo root
cd ..
npm install
```

### 3. Initialize & seed the database

```bash
cd server

# Apply schema.sql (idempotent)
npm run db:init

# Seed initial internship tracks
npm run db:seed
```

### 4. Rebuild styles (optional)

If you add new Tailwind utility classes to `public/**`, rebuild `public/css/tailwind.css`:

```bash
npm run build:css
```

### 5. Run the server

```bash
cd server
npm start        # or: npm run dev (auto-restart with node --watch)
```

Open **http://localhost:3000**.

---

## Public Pages

| Route | Page | Notes |
|-------|------|-------|
| `/` | Home | Hero, **Top Picks** (starred courses), **Internships We Offer**, Outcomes, Testimonials, FAQs |
| `/internships.html` | Internships | All active internship courses from `/api/catalogs` |
| `/apply.html` | Apply | Course fee, admin-configured payment methods, screenshot upload, and applicant account popup |
| `/intern-portal.html` | Intern Portal | Approval-gated dashboard, project milestones, chat, and PDF documents |
| `/verification.html` | Verifications | Public certificate verification by ID |
| `/login.html`, `/register.html` | Auth | Email/password authentication |
| `/admin` | Admin Portal | Login-gated dashboard (`admin` role only) |
| `/about.html`, `/team.html`, `/contact.html`, `/privacy.html` | Company pages | Editable via Admin **Site Settings** |

---

## Application & Approval Flow

1. A visitor selects an internship course (directly via **Apply Now** or from the course's `i` info view) and lands on `/apply.html?type=internship&title=...`.
2. The page displays the course's **Price (PKR)** and all enabled **Payment Methods** configured in **Admin → Site Settings → Payment Details**.
3. The applicant uploads a **payment screenshot** (via **Browse Screenshot**) and optionally enters a transaction reference.
4. Clicking **Continue & Submit Application** opens the **Applicant Account** popup asking for **Full Name, Email, and Password** (or existing account credentials).
5. The application is stored as `pending` with the uploaded screenshot. Before admin approval, attempting to sign in to `/intern-portal.html` is blocked with a pending-approval notice.
6. In **Admin → Applications**, an admin inspects the full-size payment screenshot and clicks **Approve** (which creates the intern record, Student ID, project milestones, and Offer Letter PDF) or **Reject**.
7. Once approved, the student signs in to `/intern-portal.html` with their email and password to access their dashboard.

---

## Admin Portal

The **Admin Portal** lives at `/admin` (`public/admin.html`) and is restricted strictly to `role = 'admin'`.

### Promoting an admin

All new signups default to `role = 'student'`. Promote a user to admin with:

```bash
cd server
npm run db:admin -- admin@elevatedev.pk
```

### Managing Internship Courses & Top Picks

- **Price (PKR)**: Set or update each course's registration fee directly inside the Add / Edit Internship Course modal (`price_pkr`).
- **Top Pick (`★`)**: Click the star toggle in any course row (or check **Top Pick** in the modal) to control which courses appear in the **Top Picks** section on the Home page (`is_top_pick`).
- **Safe deletion**: Deleting a course that has no references removes it; deleting a course referenced by applications or interns soft-hides it (`is_active = false`).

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

### Public Catalog & Pages — `index.js`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/catalogs` | — | Active internship courses (`price_pkr`, `is_top_pick`, etc.) |
| GET | `/api/pages` | — | CMS content for `home`, `about`, `team`, `contact`, `privacy`, and `payment` |
| GET | `/api/health` | — | Health check |

### Applications — `applications.js`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/applications` | public (credentials in body) | Submit application with required payment screenshot + applicant account `{ trackId, paymentScreenshot, paymentMethod, paymentReference, name, email, password }` |
| GET | `/api/applications/mine` | required | Current user's applications |

### Portal — `portal.js`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/portal/dashboard` · `/intern` | required (approved intern) | Returns intern dashboard or pending/rejected status gate |
| GET/POST | `/api/portal/messages` · `/read` | required | Intern ↔ Admin chat |
| GET | `/api/portal/certificate` · `/offer-letter` · `/lor` · `/invoice` | required | Download generated PDFs |

### Admin — `admin.js` (all routes `admin` only)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/admin/stats` | Dashboard KPIs, 7-day trend, recent applications |
| GET/PUT | `/api/admin/profile` | Admin profile |
| GET/POST/PUT/DELETE | `/api/admin/tracks` · `/api/admin/tracks/:id` | Internship course CRUD (`price_pkr`, `is_top_pick`, `is_active`) |
| GET | `/api/admin/applications` | List applications with payment screenshot URLs & summary |
| POST | `/api/admin/applications/:id/decide` | Approve or reject application (`approve` creates intern + offer letter) |
| GET/PATCH | `/api/admin/users` · `/users/:id/role` · `/users/:id/status` | User directory, role (`student`/`admin`), enable/disable |
| GET/POST/PUT/DELETE | `/api/admin/verifications` | Certificate verification records CRUD |
| GET/PUT | `/api/admin/pages` · `/api/admin/pages/:slug` | Site Settings & Payment Details CMS (`home`, `about`, `team`, `contact`, `privacy`, `payment`) |
| GET/POST | `/api/admin/interns` · `/messages` · `/guest-messages` | Intern management & unified chat inbox |

### Verification, Contact, Chat & Files
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/verify/?student_id=...` · `/api/verify/certificate` | Public certificate lookup & PDF download |
| POST | `/api/contact` | Contact form submission |
| POST/GET | `/api/chat/onboard` · `/send` · `/messages` · `/read` | Guest support chat |
| GET | `/api/files/:name` | Generated PDFs and uploaded payment/chat images |

---

## Database Schema

All application tables live in the `public` schema; auth accounts are referenced from `neon_auth.user`.

| Table | Purpose |
|-------|---------|
| `users` | App users with `role` (`student` / `admin`), profile fields, `status` |
| `internship_tracks` | Internship courses (`title`, `slug`, `category`, `description`, `image`, `price_pkr`, `is_active`, `is_top_pick`) |
| `applications` | Course applications (`status`, `payment_screenshot_url`, `payment_method`, `payment_reference`) |
| `interns` | Approved interns — cohort, Student ID, milestones, document statuses |
| `intern_projects` | 4 weekly project milestones per intern |
| `intern_checkpoints` | Progress checklist items per intern |
| `certificates` / `offer_letters` / `lor_documents` | Issued PDF documents |
| `announcements` / `resources` | Intern announcements & learning resources |
| `messages` / `guest_messages` | Intern chat & public Support Chat messages |
| `contact_messages` | Contact form inquiries |
| `site_settings` | Key/value JSON storage for Site Settings & Payment Details |

---

## Scripts

### Root (frontend tooling)
| Command | Description |
|---------|-------------|
| `npm run build:css` | Rebuild `public/css/tailwind.css` from `public/**` sources |

### Server (`cd server`)
| Command | Description |
|---------|-------------|
| `npm start` | Run the Express server |
| `npm run dev` | Run with auto-restart (`node --watch`) |
| `npm run db:init` | Apply `schema.sql` |
| `npm run db:seed` | Seed initial internship courses (idempotent) |
| `npm run db:admin -- <email>` | Promote a user to `admin` |

---

## Deployment Notes

1. **Backend & Frontend**: Deploy `server/` alongside `public/` on a Node host (Render, Railway, Fly.io, VPS) with `NODE_ENV=production` and `APP_ORIGIN` set to your domain.
2. **Database**: Provision a Neon Postgres database, set `DATABASE_URL`, and run `npm run db:init` (and optionally `npm run db:seed`).
3. **Auth**: Configure `NEON_AUTH_URL`, `NEON_AUTH_JWKS_URL`, and `NEON_AUTH_ORIGIN` and allow your production origin in NeonAuth.
4. **First Admin**: Sign up once, then run `npm run db:admin -- <your-email>` to unlock `/admin`. Configure your payment methods in **Site Settings → Payment Details** and set prices on each internship course.

---

## Security Notes

- `server/.env` and `server/data/` are **gitignored** — never commit secrets or uploaded user files.
- Passwords are handled exclusively by NeonAuth; the app stores only an `auth_id` reference.
- Sessions use signed `httpOnly`, `sameSite: lax` cookies (`edev_session`) verified against NeonAuth JWKS.
- All `/api/admin/*` endpoints enforce `authRequired` + `requireRole('admin')`.
- Rate limiting is enabled on authentication, contact, chat, and verification endpoints.
- Always set a strong `SESSION_SECRET` in production.

---

## License

Private project. All rights reserved.
