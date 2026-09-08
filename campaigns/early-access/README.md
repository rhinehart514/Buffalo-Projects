# Buffalo Projects early access

An independent one-page campaign site. It has its own package, build, Vercel project, and production URL. It imports no application code and does not navigate into the main Buffalo Projects app.

Run `npm ci`, `npm run build`, and `npm start` in this directory. The production-mode local server uses port 3010. `npm run dev` uses the same port.

Server-only settings: FIREBASE_SERVICE_ACCOUNT_BASE64, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN. Vercel stores these as sensitive production variables. Contact requests use the existing Firebase infrastructure, in the dedicated earlyAccessRequests collection; this site sends no automatic emails. Optional SITE_URL overrides the canonical production URL.

The notebook is a complete image with safe margins. The rocket and buildings reuse established Buffalo drawings. Source marks come from provider sites. Lightcast is described as incoming, and all other providers as under consideration.

Publish from this directory with Vercel CLI using this project's own .vercel link. Never deploy the repository root to update this campaign.

Production: https://buffalo-projects-early-access.vercel.app
Deployment: dpl_6RgEDcMDNWwfW4i9EJXjykkLa21d

Verified on production: public HTTP 200; canonical and 1200×630 Open Graph image; real consented form submission persisted and the temporary test record was removed; layouts at 320, 360, 768, 1280, 1600px; no broken images or internal app links. Production build includes type validation. npm audit reports zero vulnerabilities. No LinkedIn post or outreach was sent.

### Custom-domain routing (September 8 update)
Public URL: https://buffaloprojects.com/early-access.
The standalone Next.js app uses basePath /early-access; all its assets and API
are namespaced under that path. Main Vercel project routing rule
91533fe3-4284-4505-9b3b-ee7d994c0fad rewrites
^(/early-access(?:/.*)?)$ to https://buffalo-projects-early-access.vercel.app$1.
This project-level rule is published independently of the main application.
Standalone root redirects to the canonical public URL through routing rule
83f76010-62b3-49ae-8ff3-b298b0324a28.
Deployment: dpl_Aq6Fd3snaHjxjuTJCAVdNhbG3kp8.
Verified canonical page, social image (200), API validation (400 for invalid
input), desktop/mobile layout, category animation, and outline-free field focus.
