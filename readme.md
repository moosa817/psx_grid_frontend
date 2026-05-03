# PSX Grid — Auth & User Accounts

User authentication, account tiers, and access control for PSX Grid. This document covers how users sign up and sign in, what each tier can do, how payments work, and how the backend enforces limits.

---

## Tiers at a Glance

| Feature | Free | Premium | Business |
|---|---|---|---|
| Browse companies & filings | ✅ | ✅ | ✅ |
| View filing metadata | ✅ | ✅ | ✅ |
| AI queries per day | 5 | 100 | 500 |
| Query history | ❌ | ✅ | ✅ |
| Advanced filters (date, doc type) | ❌ | ✅ | ✅ |
| Multi-company comparison queries | ❌ | ✅ | ✅ |
| Watchlist | ❌ | ✅ | ✅ |
| Team seats | ❌ | ❌ | ✅ (up to 10) |
| Seat management dashboard | ❌ | ❌ | ✅ |
| Payment | Free | Stripe / JazzCash / EasyPaisa | Stripe / JazzCash / EasyPaisa |

---

## Sign-In Methods

Users can authenticate via:

- **Email + password** — standard credential-based auth with hashed passwords
- **Google OAuth** — one-click sign in via Google, no password needed

Both methods produce the same session token and resolve to the same `User` record. A user who signed up with Google can link a password later, and vice versa.

---

## Folder Structure

Auth and accounts touch both the backend and frontend. Here is where everything lives:

```
backend/
└── app/
    ├── auth/
    │   ├── router.py           # POST /auth/register, /auth/login, /auth/logout
    │   ├── google.py           # Google OAuth flow (redirect + callback)
    │   ├── jwt.py              # Issue + verify JWT access tokens
    │   ├── password.py         # bcrypt hash + verify
    │   └── deps.py             # get_current_user() FastAPI dependency
    │
    ├── users/
    │   ├── router.py           # GET /users/me, PATCH /users/me
    │   ├── models.py           # User, Subscription, TeamMembership ORM models
    │   ├── schemas.py          # Pydantic request/response schemas
    │   └── service.py          # User CRUD, tier resolution logic
    │
    ├── billing/
    │   ├── router.py           # POST /billing/checkout, /billing/portal
    │   ├── stripe.py           # Stripe checkout session + webhook handler
    │   ├── local_payments.py   # JazzCash + EasyPaisa integration
    │   └── webhooks.py         # Handle payment confirmation → upgrade tier
    │
    └── teams/
        ├── router.py           # CRUD for team seats under a Business account
        ├── models.py           # Team, TeamMembership ORM models
        └── service.py          # Invite, remove, list members

frontend/
└── app/
    ├── (auth)/
    │   ├── login/
    │   │   └── page.tsx        # /login — email form + Google button
    │   ├── register/
    │   │   └── page.tsx        # /register — email form + Google button
    │   └── layout.tsx          # Centered card layout for auth pages
    │
    ├── account/
    │   ├── page.tsx            # /account — profile, current plan, usage
    │   ├── billing/
    │   │   └── page.tsx        # /account/billing — upgrade, payment history
    │   └── team/
    │       └── page.tsx        # /account/team — manage seats (Business only)
    │
    └── components/
        └── auth/
            ├── LoginForm.tsx
            ├── RegisterForm.tsx
            ├── GoogleButton.tsx
            ├── PlanBadge.tsx       # Free / Premium / Business label
            └── UpgradePrompt.tsx   # Shown when free user hits query limit
```

---

## Database Models

### User

```
User
├── id                UUID, primary key
├── email             unique, indexed
├── hashed_password   nullable (null if Google-only account)
├── google_id         nullable (null if email-only account)
├── full_name
├── avatar_url        nullable
├── is_verified       bool (email verification)
├── is_active         bool
├── created_at
└── updated_at
```

### Subscription

```
Subscription
├── id
├── user_id           FK → User
├── tier              enum: free | premium | business
├── status            enum: active | cancelled | past_due | trialing
├── payment_provider  enum: stripe | jazzcash | easypaisa | manual
├── provider_sub_id   provider's subscription ID (for webhooks)
├── current_period_end  datetime — when the current billing period ends
├── created_at
└── updated_at
```

One subscription per user. Free users have a subscription row with `tier = free` — this makes tier checks uniform everywhere.

### Team (Business only)

```
Team
├── id
├── name
├── owner_id          FK → User (the Business account holder)
├── max_seats         int (default 10)
└── created_at

TeamMembership
├── id
├── team_id           FK → Team
├── user_id           FK → User
├── role              enum: owner | member
├── invited_email     for pending invites not yet accepted
├── status            enum: active | invited | removed
└── joined_at
```

---

## Authentication Flow

### Email + Password

```
Register:
POST /auth/register  { email, password, full_name }
  → hash password with bcrypt
  → create User + free Subscription
  → send verification email
  → return JWT access token

Login:
POST /auth/login  { email, password }
  → verify password hash
  → return JWT access token + refresh token
```

### Google OAuth

```
1. Frontend redirects to GET /auth/google/login
2. Backend redirects to Google consent screen
3. Google redirects back to GET /auth/google/callback?code=...
4. Backend exchanges code for Google user info
5. If google_id exists → log in existing user
   If email exists but no google_id → link accounts
   If neither → create new User + free Subscription
6. Return JWT access token
```

### Token Strategy

- **Access token** — JWT, short-lived (15 minutes), sent in `Authorization: Bearer` header
- **Refresh token** — opaque token, long-lived (30 days), stored in httpOnly cookie
- Frontend uses the access token for all API calls; silently refreshes via the cookie when expired

---

## Access Control

Every protected API route runs `get_current_user()` as a FastAPI dependency. This resolves the JWT to a `User` object with their active `Subscription` attached.

Tier enforcement is done via a second dependency layer:

```python
# deps.py

async def require_premium(user = Depends(get_current_user)):
    if user.subscription.tier not in ("premium", "business"):
        raise HTTPException(403, "Premium plan required")
    return user

async def require_business(user = Depends(get_current_user)):
    if user.subscription.tier != "business":
        raise HTTPException(403, "Business plan required")
    return user
```

Applied per route:

```python
# ai.py
@router.post("/ai/query")
async def ai_query(body: AIQueryRequest, user = Depends(get_current_user)):
    await enforce_daily_query_limit(user)   # checks tier + usage count
    ...
```

### Daily Query Limits

Query counts are tracked in Redis (or a simple DB table if Redis is not yet in the stack):

```
QueryUsage
├── user_id
├── date          (UTC date)
└── count         (incremented on each AI query)
```

Limits by tier:

| Tier | Daily AI query limit |
|---|---|
| Free | 5 |
| Premium | 100 |
| Business | 500 (shared across all team members) |

When a free user hits 5 queries, the API returns a `429` with a structured error that the frontend renders as `UpgradePrompt.tsx`.

---

## Billing

### Stripe

Used for card payments — international cards, Pakistani Visa/Mastercard.

Flow:
1. User clicks upgrade on `/account/billing`
2. Frontend calls `POST /billing/checkout { tier, payment_provider: "stripe" }`
3. Backend creates a Stripe Checkout Session and returns the URL
4. User completes payment on Stripe-hosted page
5. Stripe sends `checkout.session.completed` webhook to `POST /billing/webhooks/stripe`
6. Backend updates `Subscription.tier` and `Subscription.status`

### JazzCash + EasyPaisa

Used for local Pakistani mobile wallet payments.

Flow:
1. User selects JazzCash or EasyPaisa on `/account/billing`
2. Backend calls the respective payment gateway API to initiate a payment request
3. User completes payment on their phone
4. Gateway sends a callback to `POST /billing/webhooks/jazzcash` or `/easypaisa`
5. Backend verifies the callback signature, updates subscription

Both local payment providers require a registered merchant account. Credentials go in `.env`.

### Webhook Security

- Stripe webhooks are verified using `stripe.Webhook.construct_event()` with the signing secret
- JazzCash and EasyPaisa callbacks are verified using their respective HMAC signature schemes
- All webhook endpoints reject requests with invalid signatures with a `400`

---

## Frontend Account Pages

### `/login` and `/register`

Clean centered card layout. Email input, password input, Google OAuth button. No distractions. Redirect to `/` on success or back to the page the user was trying to reach.

### `/account`

Shows:
- Profile info (name, email, avatar)
- Current plan with `PlanBadge` and period end date
- Today's AI query usage (e.g. "3 of 5 queries used")
- Link to `/account/billing` to upgrade or manage plan

### `/account/billing`

- Current plan summary
- Upgrade options — Premium and Business cards with pricing
- Payment method selector — Stripe (card) or local (JazzCash / EasyPaisa)
- Payment history — list of past invoices
- Cancel subscription option

### `/account/team` (Business only)

- List of current team members with their role and join date
- Invite new member by email — sends an invitation link
- Remove a member
- Seats used vs total (e.g. "4 of 10 seats used")

Business account owner manages all seats. Invited members sign up or log in normally — they are automatically linked to the team.

---

## UpgradePrompt Component

When a free user hits their daily query limit, `CitedAnswer.tsx` renders `UpgradePrompt.tsx` instead of an answer:

```
┌──────────────────────────────────────────────┐
│  You've used all 5 free queries for today.   │
│                                              │
│  Upgrade to Premium for 100 queries/day      │
│  and full access to filters and history.     │
│                                              │
│  [ Upgrade to Premium ]   [ Maybe later ]    │
└──────────────────────────────────────────────┘
```

This is the primary conversion moment. The component appears inline in the query flow — not as a popup or a separate page — so the user sees it in context right when they need more.

---

## Environment Variables

Add to `backend/.env`:

```
# JWT
JWT_SECRET_KEY=your-secret-key
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=30

# Google OAuth
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:8000/auth/google/callback

# Stripe
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PREMIUM_PRICE_ID=
STRIPE_BUSINESS_PRICE_ID=

# JazzCash
JAZZCASH_MERCHANT_ID=
JAZZCASH_PASSWORD=
JAZZCASH_INTEGRITY_SALT=

# EasyPaisa
EASYPAISA_STORE_ID=
EASYPAISA_ACCOUNT_NUM=
EASYPAISA_SECRET_KEY=
```

Add to `frontend/.env.local`:

```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_GOOGLE_CLIENT_ID=
```

---

## Key Dependencies

**Backend:**

| Package | Purpose |
|---|---|
| `python-jose` | JWT encoding and decoding |
| `passlib[bcrypt]` | Password hashing |
| `authlib` | Google OAuth flow |
| `stripe` | Stripe Python SDK |
| `httpx` | JazzCash / EasyPaisa API calls |

**Frontend:**

| Package | Purpose |
|---|---|
| `next-auth` | Session management, Google OAuth client side |
| `@stripe/stripe-js` | Stripe.js for redirect to checkout |
| `react-hook-form` | Login and register forms |
| `zod` | Form validation schemas |

---

*Part of PSX Grid · psxgrid.pk*