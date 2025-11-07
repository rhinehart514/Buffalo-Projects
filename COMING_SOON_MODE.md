# Coming Soon Mode

## Current Status: **ENABLED** ✅

The site is currently showing a "Coming Soon" page with waitlist signup for all routes.

## What's Happening

- All traffic is redirected to `/coming-soon`
- Only the coming soon page and static assets (images, CSS, JS) can be accessed
- The normal authentication and routing middleware is bypassed
- **NO SIGN-IN ACCESS** - This is a true pre-launch waitlist mode
- Emails are captured in localStorage (can be upgraded to a backend later)

## How to Disable (When Ready to Launch)

Open `/middleware.ts` and change line 8:

```typescript
// Change this:
const COMING_SOON_MODE = true;

// To this:
const COMING_SOON_MODE = false;
```

Then redeploy or restart your dev server.

## What Happens When Disabled

Once disabled, the site will return to normal operation:

- Homepage will show the full Buffalo Projects landing page
- Authentication middleware will protect `/studio`, `/project`, `/mentor`, `/groups`
- All public routes (`/projects`, `/resources`, `/about`) will be accessible
- Public project pages will work normally

## Coming Soon Page Location

The coming soon page component is located at:

- `/app/coming-soon/page.tsx`

You can edit the content, styling, and messaging in this file.

## Design Features

The coming soon page includes:

- ✅ Clean, professional gradient design
- ✅ Buffalo Projects branding (🦬🚀)
- ✅ **Decentralized platform messaging** - "No gatekeepers. No barriers."
- ✅ **Waitlist form** - Email capture with success/error states
- ✅ Feature highlights (Promote Your Project, Build in Public, Local Resources)
- ✅ Responsive mobile/desktop layout
- ✅ SEO metadata (title, description)
- ✅ Accessible markup
- ✅ Client-side form handling with localStorage persistence

## Testing

To test the coming soon page locally:

```bash
npm run dev
# Visit http://localhost:3000 (or whichever port is available)
# Try navigating to any route - all will redirect to /coming-soon
# Submit an email to test the waitlist form
```

## Viewing Waitlist Signups

Emails are currently stored in the browser's localStorage. To view them:

1. Open browser DevTools (F12)
2. Go to Application → Local Storage → your domain
3. Look for the key `bp_waitlist`
4. The value is a JSON array of email addresses

**To export waitlist for launch**:

```javascript
// Run this in the browser console to get all emails
console.log(JSON.parse(localStorage.getItem("bp_waitlist") || "[]"));
```

**Future upgrade**: Replace localStorage with a proper backend (Firebase, Supabase, or your own API) to persist emails across browsers and devices.

---

**Note**: This is a simple toggle system. When you're ready to launch, just flip the switch in middleware.ts!
