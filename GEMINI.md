# PSX Grid - Frontend Development Guide

## Project Context
PSX Grid is a platform for browsing companies & filings, with AI queries, watchlists, and tiered access (Free, Premium, Business).

## Tech Stack (Frontend)
- Framework: Next.js (App Router)
- Auth: NextAuth, Google OAuth, Email/Password
- Styling: Custom futuristic dark and green theme with 3D buttons and animations (per user preference). Avoid TailwindCSS unless requested.
- State/Forms: React Hook Form, Zod

## Design System
- **Theme**: Futuristic, dark background (#0a0f0d), bright neon green accents (#00ff41, #008f11).
- **Buttons**: 3D effect, hover animations, glow effects.
- **Animations**: Smooth transitions, glowing pulses, fade-ins for pages.

## Directory Structure
- `app/page.tsx`: Home landing page
- `app/(auth)/login/page.tsx`: Login page
- `app/(auth)/register/page.tsx`: Register page
- `app/account/*`: Account management (profile, billing, team)

## Guidelines
- Write clean, idiomatic React and Next.js code.
- Prioritize visual aesthetics with CSS animations.
- Ensure responsive design.