# 03 · Responsive Design

> Breakpoints, mobile layouts, touch targets, and thumb-zone awareness.

## Purpose

Buffalo is mobile-first. Most builders log work from their phones. The UI must be comfortable on 375px screens, then scale gracefully to desktop. Every interactive element must be touchable, every flow must work one-handed.

## Dependencies

- Tailwind CSS
- Design system tokens
- Component library

---

## 3.1 Breakpoints

### Tailwind configuration

```ts
// tailwind.config.ts
export default {
  theme: {
    screens: {
      sm: "640px", // Large phones, small tablets
      md: "768px", // Tablets
      lg: "1024px", // Small laptops
      xl: "1280px", // Desktops
      "2xl": "1536px", // Large desktops
    },
  },
};
```

### Design approach

Mobile-first: write base styles for 375px, then add complexity at larger breakpoints.

```tsx
// Mobile: single column, full width
// Desktop: side nav, content area
<div className="flex flex-col lg:flex-row">
  <nav className="hidden lg:block lg:w-64">...</nav>
  <main className="flex-1">...</main>
</div>
```

---

## 3.2 Mobile layouts

### Navigation

**Mobile (< 768px):**

- Bottom navigation bar (fixed)
- 5 max icons: Home, Projects, Log, Coach, Profile
- Active state: filled icon + label

**Desktop (≥ 768px):**

- Side navigation (collapsible)
- Full labels visible
- Nested items expand inline

```tsx
function Navigation() {
  return (
    <>
      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 inset-x-0 md:hidden bg-white border-t safe-area-bottom">
        <div className="flex justify-around">
          <NavItem icon={HomeIcon} label="Home" href="/dashboard" />
          <NavItem
            icon={FolderIcon}
            label="Projects"
            href="/dashboard/projects"
          />
          <NavItem
            icon={PlusCircleIcon}
            label="Log"
            href="/dashboard/log"
            primary
          />
          <NavItem icon={SparklesIcon} label="Coach" href="/dashboard/coach" />
          <NavItem icon={UserIcon} label="Profile" href="/dashboard/profile" />
        </div>
      </nav>

      {/* Desktop side nav */}
      <nav className="hidden md:flex flex-col w-64 border-r">{/* ... */}</nav>
    </>
  );
}
```

### Content width

```tsx
// Max width containers
<div className="max-w-lg mx-auto px-4">     {/* Forms, single column */}
<div className="max-w-2xl mx-auto px-4">     {/* Articles, profiles */}
<div className="max-w-6xl mx-auto px-4">     {/* Dashboards, grids */}
```

### Safe areas

Handle notch and home indicator:

```css
/* iOS safe areas */
.safe-area-top {
  padding-top: env(safe-area-inset-top);
}

.safe-area-bottom {
  padding-bottom: env(safe-area-inset-bottom);
}
```

---

## 3.3 Touch targets

### Minimum sizes

Per WCAG 2.2 and Apple/Google guidelines:

| Element             | Minimum          | Recommended |
| ------------------- | ---------------- | ----------- |
| Buttons             | 44x44px          | 48x48px     |
| Links (inline)      | 44px height      | -           |
| List items          | 48px height      | 56px        |
| Icons (interactive) | 44x44px tap area | -           |

### Implementation

```tsx
// Button with proper touch target
<button className="min-h-[44px] min-w-[44px] px-4 py-2">
  Submit
</button>

// Icon button with expanded tap area
<button className="p-3 -m-3"> {/* 24px icon + 12px padding each side = 48px */}
  <TrashIcon className="w-6 h-6" />
</button>

// List item
<li className="min-h-[48px] flex items-center px-4">
  {content}
</li>
```

### Spacing between targets

Minimum 8px between adjacent touch targets to prevent mis-taps.

---

## 3.4 Thumb zone

### One-handed use

Primary actions in thumb-friendly zones:

```
┌────────────────────────┐
│   HARD TO REACH        │  ← Secondary actions, overflow menus
│                        │
├────────────────────────┤
│                        │
│   NATURAL REACH        │  ← Content, navigation
│                        │
├────────────────────────┤
│   EASY REACH           │  ← Primary actions, FAB
│                        │
└────────────────────────┘
       👍 Thumb
```

### Patterns

- **Primary CTA:** Bottom of screen, centered or right-aligned
- **Quick actions:** Bottom sheet, not top modal
- **Navigation:** Bottom bar (mobile)
- **Destructive actions:** Require confirmation, not in easy-reach zone

```tsx
// Floating action button for logging
<button className="fixed bottom-24 right-4 md:bottom-8 w-14 h-14 rounded-full bg-primary shadow-lg">
  <PlusIcon className="w-6 h-6" />
</button>
```

---

## 3.5 Typography scaling

### Base sizes

```ts
// tailwind.config.ts
fontSize: {
  'xs': ['0.75rem', { lineHeight: '1rem' }],      // 12px
  'sm': ['0.875rem', { lineHeight: '1.25rem' }],  // 14px
  'base': ['1rem', { lineHeight: '1.5rem' }],     // 16px - minimum for inputs
  'lg': ['1.125rem', { lineHeight: '1.75rem' }],  // 18px
  'xl': ['1.25rem', { lineHeight: '1.75rem' }],   // 20px
  '2xl': ['1.5rem', { lineHeight: '2rem' }],      // 24px
  '3xl': ['1.875rem', { lineHeight: '2.25rem' }], // 30px
  '4xl': ['2.25rem', { lineHeight: '2.5rem' }],   // 36px
}
```

### Responsive type

```tsx
// Headings scale up on larger screens
<h1 className="text-2xl md:text-3xl lg:text-4xl">Page Title</h1>

// Body stays consistent
<p className="text-base">Body text at 16px everywhere.</p>
```

### Input text

Never smaller than 16px to prevent iOS zoom:

```tsx
<input className="text-base" /> {/* 16px minimum */}
```

---

## 3.6 Forms

### Mobile form patterns

```tsx
function MobileForm() {
  return (
    <form className="space-y-4 px-4 pb-safe">
      {/* Full-width inputs */}
      <div>
        <label className="block text-sm font-medium mb-1">Title</label>
        <input
          className="w-full h-12 px-3 text-base border rounded-lg"
          type="text"
        />
      </div>

      {/* Textarea with auto-grow */}
      <div>
        <label className="block text-sm font-medium mb-1">Description</label>
        <textarea
          className="w-full min-h-[100px] p-3 text-base border rounded-lg resize-none"
          rows={4}
        />
      </div>

      {/* Large, full-width submit button */}
      <button
        type="submit"
        className="w-full h-12 bg-primary text-white font-medium rounded-lg"
      >
        Save
      </button>
    </form>
  );
}
```

### Keyboard handling

```tsx
// Dismiss keyboard on scroll
<div
  className="overflow-y-auto"
  onTouchMove={() => document.activeElement?.blur()}
>
  {content}
</div>;

// Move content above keyboard
useEffect(() => {
  const input = inputRef.current;
  if (input) {
    input.addEventListener("focus", () => {
      setTimeout(() => input.scrollIntoView({ behavior: "smooth" }), 300);
    });
  }
}, []);
```

---

## 3.7 Images and media

### Responsive images

```tsx
<Image
  src={project.image}
  alt={project.name}
  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
  className="w-full aspect-video object-cover rounded-lg"
/>
```

### Grid layouts

```tsx
// 1 column mobile, 2 tablet, 3 desktop
<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
  {projects.map((project) => (
    <ProjectCard key={project.id} {...project} />
  ))}
</div>
```

### Aspect ratios

```tsx
<div className="aspect-video">    {/* 16:9 */}
<div className="aspect-square">   {/* 1:1 */}
<div className="aspect-[4/3]">    {/* 4:3 */}
```

---

## 3.8 Modals and sheets

### Mobile: Bottom sheet

```tsx
function BottomSheet({ isOpen, onClose, children }) {
  return (
    <div
      className={`
        fixed inset-x-0 bottom-0 z-50
        bg-white rounded-t-2xl shadow-xl
        transform transition-transform duration-300
        ${isOpen ? "translate-y-0" : "translate-y-full"}
        max-h-[90vh] overflow-y-auto
        safe-area-bottom
      `}
    >
      {/* Drag handle */}
      <div className="flex justify-center py-3">
        <div className="w-10 h-1 bg-gray-300 rounded-full" />
      </div>

      {children}
    </div>
  );
}
```

### Desktop: Centered modal

```tsx
function Modal({ isOpen, onClose, children }) {
  return (
    <div className={`fixed inset-0 z-50 ${isOpen ? "" : "hidden"}`}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      {/* Content */}
      <div className="absolute inset-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:max-w-lg md:w-full">
        <div className="bg-white rounded-lg shadow-xl max-h-full overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}
```

---

## 3.9 Gestures

### Swipe actions

For list items (e.g., swipe to delete):

```tsx
import { useSwipeable } from "react-swipeable";

function SwipeableItem({ onDelete, children }) {
  const [offset, setOffset] = useState(0);

  const handlers = useSwipeable({
    onSwiping: ({ deltaX }) => setOffset(Math.min(0, deltaX)),
    onSwipedLeft: () => {
      if (Math.abs(offset) > 80) onDelete();
      setOffset(0);
    },
    onSwipedRight: () => setOffset(0),
  });

  return (
    <div {...handlers} className="relative overflow-hidden">
      {/* Delete action revealed on swipe */}
      <div className="absolute right-0 inset-y-0 w-20 bg-red-500 flex items-center justify-center">
        <TrashIcon className="w-6 h-6 text-white" />
      </div>

      {/* Content */}
      <div
        style={{ transform: `translateX(${offset}px)` }}
        className="bg-white"
      >
        {children}
      </div>
    </div>
  );
}
```

### Pull to refresh

```tsx
import { usePullToRefresh } from "@/hooks/usePullToRefresh";

function Feed() {
  const { pullDistance, isRefreshing, handlers } = usePullToRefresh({
    onRefresh: async () => {
      await refetchData();
    },
  });

  return (
    <div {...handlers}>
      {pullDistance > 0 && (
        <div className="flex justify-center py-4">
          <RefreshIcon className={isRefreshing ? "animate-spin" : ""} />
        </div>
      )}
      {content}
    </div>
  );
}
```

---

## 3.10 Performance

### Virtualization

For long lists (> 50 items):

```tsx
import { useVirtualizer } from "@tanstack/react-virtual";

function VirtualizedList({ items }) {
  const parentRef = useRef(null);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 72, // estimated item height
    overscan: 5,
  });

  return (
    <div ref={parentRef} className="h-screen overflow-y-auto">
      <div style={{ height: virtualizer.getTotalSize() }} className="relative">
        {virtualizer.getVirtualItems().map((virtualItem) => (
          <div
            key={virtualItem.key}
            style={{
              position: "absolute",
              top: virtualItem.start,
              height: virtualItem.size,
            }}
            className="w-full"
          >
            <ListItem item={items[virtualItem.index]} />
          </div>
        ))}
      </div>
    </div>
  );
}
```

### Lazy loading

```tsx
// Lazy load below-fold content
const HeavyComponent = lazy(() => import("./HeavyComponent"));

function Page() {
  return (
    <>
      <AboveTheFold />
      <Suspense fallback={<Skeleton />}>
        <HeavyComponent />
      </Suspense>
    </>
  );
}
```

---

## 3.11 Testing

### Unit

- Components render at all breakpoints.
- Touch target sizes meet minimums.

### Integration

- Navigation adapts between mobile/desktop.
- Forms usable on mobile (no zoom on focus).

### Manual checklist

- [ ] Test on real 375px device (iPhone SE)
- [ ] Test on real tablet (iPad)
- [ ] All buttons 44px+ tap target
- [ ] Primary actions in thumb zone
- [ ] No horizontal scroll at any breakpoint
- [ ] Keyboard doesn't obscure focused input

---

## 3.12 Estimate

| Area                                | Days |
| ----------------------------------- | ---- |
| Breakpoint system + Tailwind config | 0.5  |
| Mobile navigation                   | 1    |
| Touch targets audit + fixes         | 0.5  |
| Form components                     | 1    |
| Modal/sheet patterns                | 0.5  |
| Gesture handling                    | 0.5  |

**Total: ~4 engineering-days**
