# Production holding page

Static deployment for the temporary September 2026 outage. Includes the three approved release previews: cohorts at 469 Franklin, organizations, and projects. Illustrations reuse the application assets. The cohort rocket lands once; the header outline loops. Reduced motion displays static artwork.

Deploy the prepared output with:

```sh
npx vercel deploy --prebuilt --prod --yes --cwd artifacts/maintenance
```

All page paths return the holding page with 503, no-store, and Retry-After. Assets return normal static responses. The next application production deployment replaces the holding page.

Original application production deployment for rollback: dpl_4PAqHK27LqvmvugRK2gEDkp4NruR.

Verified local layout at 320, 360, 768, 1280, and 1600 pixels, image loading, and the static reduced-motion rules. No horizontal overflow. All three previews are visible directly, with a single-column mobile layout.
