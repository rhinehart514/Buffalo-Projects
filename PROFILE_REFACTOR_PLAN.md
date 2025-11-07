# Profile Page Complete Refactor Plan

**Date**: November 7, 2025
**Goal**: Complete redesign with YC/SF aesthetic + component extraction + bug fixes
**Current State**: 665-line monolithic component
**Target**: Modern, modular, accessible profile experience

---

## Design Direction: YC/SF Aesthetic

### Visual Principles
1. **Sharp & Minimal**: Replace rounded-3xl with subtle rounded-lg or square corners
2. **High Contrast**: Use stark black/white with accent colors
3. **Dense Information**: More content, less whitespace (like Linear/Vercel)
4. **Monochrome Base**: Gray scale primary, color only for status/actions
5. **Typographic Hierarchy**: Strong contrast between heading sizes

### Reference Examples
- **Y Combinator**: Clean orange accent, simple cards, dense lists
- **Linear**: Sharp corners, subtle borders, icon-led sections
- **Vercel**: Monochrome with single accent, minimal shadows

---

## Component Architecture

### New Structure
```
app/(studio)/profile/
├── page.tsx                          # Main page (orchestrator)
├── components/
│   ├── ProfileHeader.tsx             # Avatar, name, bio
│   ├── ProfileStats.tsx              # Stats cards grid
│   ├── ProfileEditDialog.tsx         # Edit form in dialog
│   ├── ProfilePreferences.tsx        # Settings toggles
│   ├── ProfileAccountDanger.tsx      # Password reset, delete
│   └── ProfileProjectsSection.tsx    # Projects list with actions
└── hooks/
    ├── useProfileStats.ts            # Statistics calculation
    └── useProfileActions.ts          # Edit, save, toggle handlers
```

---

## Detailed Component Specs

### 1. ProfileHeader
**Purpose**: Display user identity and bio

**Props**:
```tsx
interface ProfileHeaderProps {
  user: User;
  displayName: string;
  initials: string;
  memberSince: string;
  onEditClick: () => void;
  isEditing: boolean;
}
```

**Design Changes**:
- Remove gradient avatar → use sharp black/white contrast
- Add subtle border instead of gradient
- Make avatar smaller (80x80 → 64x64 for desktop density)
- Remove disabled photo button entirely (per user request)
- Bio: Show/hide toggle if > 200 chars

---

### 2. ProfileStats
**Purpose**: Display user statistics

**Props**:
```tsx
interface ProfileStatsProps {
  projects: number;
  pivots: number;
  publicProjects: number;
  versions: number;
  comments: number;
}
```

**Design Changes**:
- Replace rounded-2xl cards with sharp borders
- Remove colored icons → use monochrome icons
- Show "0" instead of "-" for comments (bug fix)
- Remove opacity on comments card (it's not "coming soon", it's just 0)
- Tighter grid spacing (gap-4 → gap-2)
- Consider horizontal stat bar instead of grid for density

**New Layout Option**:
```
Projects: 3  •  Pivots: 0  •  Public: 0  •  Versions: 0  •  Comments: 0
```
Single row, inline, very Linear-like

---

### 3. ProfileEditDialog
**Purpose**: Edit profile information

**Props**:
```tsx
interface ProfileEditDialogProps {
  user: User;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updates: ProfileUpdates) => Promise<void>;
}
```

**Design Changes**:
- Move from inline card → Dialog/Modal
- Sharper borders, less blur
- Simpler form layout
- Add character limits (bio: 500 chars)
- Real-time validation feedback

---

###4. ProfilePreferences
**Purpose**: Manage user settings

**Props**:
```tsx
interface ProfilePreferencesProps {
  emailNotifications: boolean;
  mentorMode: boolean;
  onToggleEmail: (value: boolean) => Promise<void>;
  onToggleMentor: (value: boolean) => Promise<void>;
  saving: boolean;
}
```

**Design Changes**:
- Remove nested borders (border-white/10 bg-[#0b0d0f]/60)
- Use simple list with dividers
- Inline labels with switches (more compact)
- Add keyboard shortcuts (e → toggle email, m → toggle mentor)

---

### 5. ProfileAccountDanger
**Purpose**: Password reset and account deletion

**Props**:
```tsx
interface ProfileAccountDangerProps {
  onPasswordReset: () => void;
  onAccountDelete: () => void;
}
```

**Design Changes**:
- Remove red gradient background
- Use simple red text for "Danger Zone"
- Confirmation dialog for delete (with "type DELETE to confirm")
- Implement password reset flow (Firebase sendPasswordResetEmail)

---

### 6. ProfileProjectsSection
**Purpose**: Display user's projects

**Props**:
```tsx
interface ProfileProjectsSectionProps {
  projects: Workspace[];
  onEdit: (workspace: Workspace) => void;
  onDelete: (workspace: Workspace) => void;
  onViewPublic: (workspace: Workspace) => void;
  onCreateNew: () => void;
}
```

**Design Changes**:
- Use WorkspaceList component (already exists)
- Add table view option (in addition to cards)
- Keyboard navigation (j/k to move, enter to open)
- Quick filter: All / Public / Private
- Sort: Recent / Name / Stage

---

## Bug Fixes (From Audit)

### 1. Invalid Date Display ✅
**Current**:
```tsx
return date.toLocaleDateString("en-US", {
  month: "long",
  year: "numeric",
});
```

**Fix**:
```tsx
const memberSince = useMemo(() => {
  if (!user?.createdAt) return "Recently";
  try {
    const date = user.createdAt instanceof Date
      ? user.createdAt
      : new Date(user.createdAt);

    if (isNaN(date.getTime())) return "Recently";

    return date.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  } catch {
    return "Recently";
  }
}, [user?.createdAt]);
```

---

### 2. Comments Stat Dash → 0 ✅
**Current**:
```tsx
<div className="text-3xl font-bold text-foreground">-</div>
```

**Fix**:
```tsx
<div className="text-3xl font-bold text-foreground">{stats.comments}</div>
```

Remove opacity-50 from card

---

### 3. Remove Photo Upload Button ✅
**Current**:
```tsx
<button
  className="..."
  title="Change photo (coming soon)"
  disabled
>
  <Camera className="h-4 w-4" />
</button>
```

**Fix**: Delete entire button element

---

### 4. Accessibility Warnings (Mobile Menu) ✅
**Location**: `LandingNav.tsx` Sheet component

**Current Issue**: DialogContent missing proper ARIA

**Fix**: Add explicit IDs and aria attributes
```tsx
<SheetContent
  aria-labelledby="mobile-menu-title"
  aria-describedby="mobile-menu-description"
>
  <SheetHeader>
    <SheetTitle id="mobile-menu-title">Navigate</SheetTitle>
    <SheetDescription id="mobile-menu-description">
      Site navigation menu...
    </SheetDescription>
  </SheetHeader>
</SheetContent>
```

---

## Custom Hooks

### useProfileStats
**Purpose**: Calculate and memoize statistics

```tsx
export function useProfileStats(workspaces: Workspace[], userId: string | undefined) {
  return useMemo(() => {
    const userWorkspaces = workspaces.filter((w) => w.ownerId === userId);
    return {
      projects: userWorkspaces.length,
      publicProjects: userWorkspaces.filter((w) => w.isPublic).length,
      pivots: userWorkspaces.reduce((acc, w) => acc + (w.pivots?.length || 0), 0),
      versions: userWorkspaces.reduce((acc, w) => acc + (w.versions?.length || 0), 0),
      comments: 0, // TODO: Integrate comment count
    };
  }, [workspaces, userId]);
}
```

---

### useProfileActions
**Purpose**: Centralize all profile actions

```tsx
export function useProfileActions(user: User | null) {
  const updateProfile = useAuthStore((state) => state.updateProfile);

  const handleSaveProfile = useCallback(async (updates: ProfileUpdates) => {
    if (!user) return;
    try {
      await updateProfile(updates);
      toast.success("Profile updated");
    } catch (error) {
      toast.error(error.message);
    }
  }, [user, updateProfile]);

  const handleToggleEmail = useCallback(async (value: boolean) => {
    // ... implementation
  }, [user, updateProfile]);

  const handleToggleMentor = useCallback(async (value: boolean) => {
    // ... implementation
  }, [user, updateProfile]);

  return {
    handleSaveProfile,
    handleToggleEmail,
    handleToggleMentor,
  };
}
```

---

## YC/SF Aesthetic Implementation

### Color Palette
```tsx
// Replace gradient avatars with:
bg-black border-2 border-white/20

// Replace colored stat icons with:
text-foreground (monochrome)

// Replace rounded-3xl with:
rounded-lg border border-border

// Accent color (sparingly):
text-orange-500 (for active states only)
```

### Typography
```tsx
// Headings: Tighter line-height
className="font-display text-2xl leading-tight"

// Body: Increase density
className="text-sm leading-snug"

// Reduce gap between sections
gap-8 → gap-6
```

### Spacing
```tsx
// Page container: Narrower max-width
max-w-5xl → max-w-4xl

// Card padding: Tighter
p-6 → p-4

// Section gaps: Denser
gap-6 → gap-4
```

---

## Implementation Steps

### Phase 1: Component Extraction (No UI Changes)
1. Create `ProfileHeader.tsx` - extract lines 289-360
2. Create `ProfileStats.tsx` - extract lines 363-411
3. Create `ProfileEditDialog.tsx` - extract lines 414-501
4. Create `ProfilePreferences.tsx` - extract lines 504-558
5. Create `ProfileAccountDanger.tsx` - extract lines 561-613
6. Refactor `page.tsx` to use new components

**Validation**: App should look identical after Phase 1

---

### Phase 2: Bug Fixes
1. Fix memberSince date calculation
2. Change comments "-" → "0"
3. Remove photo upload button
4. Fix accessibility warnings in LandingNav

**Validation**: All audit issues resolved

---

### Phase 3: YC/SF Redesign
1. Update color palette (remove gradients, use monochrome)
2. Replace rounded-3xl with rounded-lg
3. Tighten spacing (gaps, padding)
4. Update typography (line-height, sizes)
5. Redesign stats (consider inline format)
6. Convert edit form to dialog

**Validation**: Compare with Linear/Vercel/YC for aesthetic alignment

---

### Phase 4: Performance & UX Enhancements
1. Add `useProfileStats` hook
2. Add `useProfileActions` hook
3. Implement keyboard shortcuts
4. Add table view for projects
5. Add loading skeletons
6. Optimize re-renders with React.memo

---

## Success Metrics

| Metric | Before | Target | How to Measure |
|--------|--------|--------|----------------|
| File size | 665 lines | < 200 lines | Line count in page.tsx |
| Component count | 1 (monolith) | 6+ components | Count files in components/ |
| Bug fixes | 4 open issues | 0 issues | Audit checklist |
| Accessibility | Warnings present | 0 warnings | Browser console |
| Design alignment | Mixed aesthetic | YC/SF style | Visual comparison |
| User feedback | N/A | Positive | Manual testing |

---

## Rollback Plan

All changes will be committed in phases:
1. Commit after component extraction (Phase 1)
2. Commit after bug fixes (Phase 2)
3. Commit after redesign (Phase 3)
4. Commit after enhancements (Phase 4)

If issues arise, revert to previous phase commit.

---

## Testing Checklist

### Functional Testing
- [ ] Profile loads correctly
- [ ] Stats display accurate numbers
- [ ] Edit profile saves successfully
- [ ] Email notifications toggle works
- [ ] Mentor mode toggle works
- [ ] Projects list displays
- [ ] Project actions (edit, delete, view) work
- [ ] Create new project button works

### Visual Testing
- [ ] Mobile responsive (375px, 768px, 1024px)
- [ ] Dark mode consistent
- [ ] Typography hierarchy clear
- [ ] Spacing consistent
- [ ] Icons aligned properly
- [ ] Buttons have proper states (hover, active, disabled)

### Accessibility Testing
- [ ] Keyboard navigation works (Tab, Enter, Escape)
- [ ] Screen reader friendly (test with VoiceOver/NVDA)
- [ ] Focus indicators visible
- [ ] Color contrast meets WCAG AA
- [ ] No console warnings

### Performance Testing
- [ ] Page loads in < 1 second
- [ ] No unnecessary re-renders
- [ ] Images/avatars lazy load
- [ ] Smooth animations (60fps)

---

## Timeline Estimate

- **Phase 1** (Component Extraction): 30-45 minutes
- **Phase 2** (Bug Fixes): 15-20 minutes
- **Phase 3** (YC/SF Redesign): 45-60 minutes
- **Phase 4** (Enhancements): 30-45 minutes

**Total**: 2-3 hours for complete refactor

---

## Next Steps

1. ✅ Get user approval on plan
2. Start Phase 1: Component extraction
3. Test after each phase
4. Capture before/after screenshots
5. Update documentation

---

**Refactor Plan Created**: November 7, 2025
**Status**: Awaiting approval to begin implementation

