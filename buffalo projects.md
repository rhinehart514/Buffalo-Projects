# Buffalo Projects — Overview

Buffalo Projects is an entrepreneurial workspace and learning platform built for students, educators, and founders in the Buffalo, NY ecosystem. It provides practical tools to go from idea to validated project, plus a showcase for the local community.

## Purpose
- Help users structure ideas using proven frameworks (Business Model Canvas, Lean Canvas)
- Guide customer discovery and MVP planning
- Enable journaling, documentation, and public project profiles
- Support classroom use with class codes and teacher oversight

## Who It’s For
- Students: learn entrepreneurship by doing, with structured tools
- Group leaders/facilitators: manage groups, monitor progress, and assess workspaces
- Founders: plan, validate, and share projects with the community

## Core Features
- Business Model Canvas and Lean Canvas with AI assistance
- Customer interview planning and insights tracking
- MVP planner with effort/impact prioritization
- Project journal and notes (versioning and pivots awareness)
- Document uploads and previews (PDF, DOC, TXT, MD)
- Public projects gallery and resource hub for Buffalo
- Group portal (group code access pattern)

## Technology Snapshot
- Frontend: React 19, TypeScript, Vite, Tailwind CSS v3, Zustand
- Data: Firebase (Auth, Firestore, Storage) with localStorage fallback
- AI: Google Gemini integration for contextual suggestions
- Analytics: Google Analytics + PostHog (optional via env)
- Error tracking: Sentry prepared (not yet initialized)

## How It Works (High Level)
1. Create or join a workspace using a BUF-XXXX code
2. Fill out canvas tools, capture interviews, and plan MVP
3. Keep a journal to record progress and pivots
4. Optionally share a public profile of your project
5. In class settings, teachers can view student progress

## Value Proposition
- Practical, structured tools reduce guesswork and busywork
- AI suggestions accelerate learning and iteration
- Offline-friendly; syncs to cloud when signed in
- Local ecosystem integration for Buffalo-specific opportunities

## Getting Started
- Local: `npm install` then `npm run dev`
- Deploy: `npx vercel --prod` (or any static host)
- Configure: set `VITE_FIREBASE_*` and optional analytics/AI env vars

## Current Status (Short)
- Stable frontend with production build configuration
- Firebase integration available when env is provided
- Sentry not yet initialized; analytics optional
- Next: unify navigation, add observability, expand accessibility and tests

For deeper technical and roadmap details, see `README.md`, `docs/STATUS.md`, and `docs/ROADMAP_Q4_2025.md`.
