# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in Buffalo Projects, please report it responsibly.

**Email:** security@buffaloprojects.com

**Please include:**

- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Suggested fix (if you have one)

**Do not** open a public GitHub issue for security vulnerabilities.

## Response Timeline

- **Acknowledgment:** Within 48 hours
- **Assessment:** Within 1 week
- **Fix:** Depends on severity, but we prioritize security issues above all other work

## Scope

This policy covers the Buffalo Projects codebase and any services running at buffaloprojects.com.

## Security Practices

- All user input is sanitized (DOMPurify)
- Firestore security rules enforce data privacy
- Server-side session cookies (httpOnly, secure, sameSite)
- Admin routes gated by email allowlist
- No secrets in the codebase — all credentials via environment variables
- Dependencies audited regularly (`pnpm audit`)

## Supported Versions

We only support the latest version deployed to production. If you're self-hosting, keep your fork up to date.
