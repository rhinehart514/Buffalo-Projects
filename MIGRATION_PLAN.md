# Buffalo Projects - Complete Migration Plan

**Date**: November 6, 2025
**Goal**: Update entire project to new taxonomy and '26 architecture

---

## 🎯 Taxonomy Changes

### Route Renaming

```
OLD                          NEW
/projects                 →  /gallery
/studio                   →  /workspace
/studio/new               →  /workspace/new
/signup                   →  /join
/resources                →  [Keep for now, move to '26 later]
```

### Navigation Labels

```
OLD                          NEW
"Projects"                →  "Gallery"
"My Studio"               →  "Workspace"
"Discover"                →  "Gallery"
"Sign Up"                 →  "Join"
```

---

## 📁 File Migrations Needed

### 1. Route Files (app directory)

**Create New Routes**:

- [ ] `app/(public)/gallery/page.tsx` (copy from projects)
- [ ] `app/(public)/gallery/[slug]/page.tsx` (copy from p/[slug])
- [ ] `app/(studio)/workspace/page.tsx` (copy from studio)
- [ ] `app/(studio)/workspace/new/page.tsx` (copy from studio/new)
- [ ] `app/(auth)/join/page.tsx` (copy from signup)

**Keep as Redirects** (for backward compatibility):

- [ ] `app/(public)/projects/page.tsx` → redirect to /gallery
- [ ] `app/(studio)/studio/page.tsx` → redirect to /workspace
- [ ] `app/(auth)/signup/page.tsx` → redirect to /join

**'26 Architecture**:

- [x] `app/26/page.tsx` (already created)
- [ ] `app/(public)/programs/page.tsx` (new)
- [ ] `app/(public)/field-guide/page.tsx` (new)

### 2. Component Files

**Already Updated**:

- [x] `src/components/navigation/PlatformNavNext.tsx`

**Need Updates**:

- [ ] All workspace-related components (update imports)
- [ ] Project gallery components (update routes)
- [ ] Auth flow components (update redirect targets)

### 3. Service Files

**Check for hardcoded routes in**:

- [ ] `src/services/firebaseDatabase.ts`
- [ ] `src/services/firebaseAuth.ts`
- [ ] `src/services/localWorkspaceService.ts`

### 4. Configuration Files

**Update**:

- [ ] `next.config.mjs` (redirects)
- [ ] `middleware.ts` (protected routes)
- [ ] Any sitemap generation

---

## 🔄 Migration Strategy

### Phase 1: Create New Routes (Copy)

Copy existing functionality to new routes without breaking old ones.

### Phase 2: Add Redirects

Old routes redirect to new routes (301 permanent).

### Phase 3: Update Internal Links

Update all internal navigation to use new routes.

### Phase 4: Update Components

Update component file paths and imports.

### Phase 5: Cleanup

Remove old route files, add deprecation notices.

---

## 🚀 Execution Order

1. Create new route files (duplicates for now)
2. Add redirect middleware
3. Update navigation (already done)
4. Update all internal router.push() calls
5. Update Link href attributes
6. Test all flows
7. Add deprecation warnings to old routes
8. Update documentation

---

## ⚠️ Critical Considerations

### SEO Impact

- Use 301 redirects for old URLs
- Keep redirects for 6+ months
- Update sitemap.xml
- Update robots.txt if needed

### Database References

- Do NOT change Firestore collection names
- Collection names can stay as "workspaces", "public_projects"
- Only user-facing URLs change

### Backward Compatibility

- Keep old routes as redirects
- Don't break existing bookmarks
- Don't break shared links

---

## 🧪 Testing Checklist

### Navigation Tests

- [ ] Homepage → Gallery
- [ ] Gallery → Project detail
- [ ] Auth → Workspace
- [ ] Workspace → New project
- [ ] Old /projects → Redirects to /gallery
- [ ] Old /studio → Redirects to /workspace

### Link Tests

- [ ] All internal links work
- [ ] All buttons navigate correctly
- [ ] Breadcrumbs show correct paths

### SEO Tests

- [ ] Redirects are 301 (permanent)
- [ ] Canonical URLs updated
- [ ] Sitemap updated
- [ ] OpenGraph URLs correct

---

_Ready to execute migration in phases_
