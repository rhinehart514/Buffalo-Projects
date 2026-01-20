# Buffalo Projects: Educator Workspace Pivot

## Overview

Transform Buffalo Projects from a public portfolio platform into a **private progress tracking tool for educators** monitoring student project development.

## Final Decisions (Jan 2026)

| Question                  | Decision                                                   |
| ------------------------- | ---------------------------------------------------------- |
| Can projects exist alone? | **Yes** - Users can create personal projects               |
| Who can be an educator?   | **Anyone** - But need `.edu` email to share workspace code |
| Terminology               | **Workspace** (not classroom/cohort)                       |
| Student visibility        | **Educator controls** per-workspace setting                |
| Existing public projects  | **Archive and privatize all**                              |

## Core Changes

### 1. Access Model

- **Anyone** can create projects (standalone or in workspace)
- **Anyone** can create a workspace
- **Only .edu verified users** can share workspace join codes
- This soft-gates the feature while allowing exploration

### 2. Visibility Model

- All projects private by default
- Projects visible within workspace (if educator enables)
- Educator controls whether students see each other's work

### 3. Feature Removal

- Remove public gallery/discovery
- Remove public project pages (`/p/[slug]`)
- Remove "publish" functionality
- Archive all existing public projects

---

## Implementation Phases

### Phase 1: Data Model Updates

#### User Type Changes

```typescript
interface User {
  // ... existing fields
  role: "educator" | "student"; // NEW - Required
  institution?: string; // NEW - Optional
  classrooms?: string[]; // NEW - Classroom codes (educators)
  enrolledClassrooms?: string[]; // NEW - Classroom codes (students)
}
```

#### Rename Group → Classroom

```typescript
interface Classroom {
  id: string;
  code: string; // BUF-CLASS-XXXX
  name: string;
  description?: string;
  educatorId: string; // Owner (educator)
  institution?: string;
  semester?: string;

  // Visibility Setting
  studentVisibility: "private" | "classroom"; // NEW
  // "private": Students only see own project
  // "classroom": Students see all classmates' projects

  // Enrollment
  students: ClassroomStudent[];
  studentIds: string[]; // For Firestore rules

  // Timestamps
  createdAt: Timestamp;
  updatedAt: Timestamp;

  // Analytics (existing from Group)
  // - Avg canvas completion
  // - Stage distribution
  // - Active projects count
}

interface ClassroomStudent {
  uid: string;
  email?: string;
  displayName?: string;
  workspaceCode: string; // Their project
  joinedAt: string;
  lastActivity?: string;
}
```

#### Workspace Changes

```typescript
interface Workspace {
  // ... existing fields

  // Remove public-related fields (deprecated)
  isPublic: false; // Always false now
  publishedAt?: never; // Removed
  publishTrack?: never; // Removed
  slug?: never; // Removed

  // Classroom association
  classroomCode?: string; // Replaces classCode
}
```

### Phase 2: Service Layer

#### Create classroomService.ts

```typescript
// Refactor groupService.ts → classroomService.ts

export const classroomService = {
  // Educator operations
  createClassroom(input: CreateClassroomInput): Promise<Classroom>
  getEducatorClassrooms(): Promise<Classroom[]>
  updateClassroom(code: string, updates: Partial<Classroom>): Promise<Classroom>
  deleteClassroom(code: string): Promise<void>

  // Student operations
  joinClassroom(classroomCode: string): Promise<Classroom>
  leaveClassroom(classroomCode: string): Promise<void>
  getStudentClassrooms(): Promise<Classroom[]>

  // Shared operations
  getClassroom(code: string): Promise<Classroom | null>
  getClassroomProjects(code: string): Promise<Workspace[]>

  // Analytics (existing from groupService)
  getClassroomAnalytics(code: string): Promise<ClassroomAnalytics>
  exportToCSV(code: string): Promise<string>
}
```

### Phase 3: Firestore Rules

```
// firestore.rules updates

// Helper functions
function isEducator() {
  return isAuthenticated() &&
         get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == "educator"
}

function isClassroomEducator(classroomCode) {
  return isAuthenticated() &&
         exists(/databases/$(database)/documents/classrooms/$(classroomCode)) &&
         get(/databases/$(database)/documents/classrooms/$(classroomCode)).data.educatorId == request.auth.uid
}

function isClassroomStudent(classroomCode) {
  return isAuthenticated() &&
         exists(/databases/$(database)/documents/classrooms/$(classroomCode)) &&
         request.auth.uid in get(/databases/$(database)/documents/classrooms/$(classroomCode)).data.studentIds
}

function isInClassroom(classroomCode) {
  return isClassroomEducator(classroomCode) || isClassroomStudent(classroomCode)
}

function canViewClassroomProject(workspace) {
  // Owner can always view
  if (workspace.ownerId == request.auth.uid) return true;

  // No classroom association = owner only
  if (workspace.classroomCode == null) return false;

  let classroom = get(/databases/$(database)/documents/classrooms/$(workspace.classroomCode)).data;

  // Educator can always view
  if (classroom.educatorId == request.auth.uid) return true;

  // Student can view if visibility is "classroom"
  if (request.auth.uid in classroom.studentIds && classroom.studentVisibility == "classroom") {
    return true;
  }

  return false;
}

// Workspace rules
match /workspaces/{workspaceCode} {
  // Read: Owner OR classroom member (if visibility allows)
  allow read: if isAuthenticated() && canViewClassroomProject(resource.data);

  // List: Only return workspaces user can access
  allow list: if isAuthenticated() && request.query.limit <= 50;

  // Create: Authenticated user, must be owner
  allow create: if isAuthenticated() &&
                   request.auth.uid == request.resource.data.ownerId;

  // Update: Owner only
  allow update: if isAuthenticated() &&
                   resource.data.ownerId == request.auth.uid;

  // Delete: Owner only
  allow delete: if isAuthenticated() &&
                   resource.data.ownerId == request.auth.uid;
}

// Classroom rules
match /classrooms/{classroomCode} {
  allow read: if isInClassroom(classroomCode);
  allow create: if isEducator();
  allow update, delete: if isClassroomEducator(classroomCode);
}
```

### Phase 4: UI/UX Changes

#### Routes to Keep (Rename)

```
/dashboard                    → User's projects + classrooms
/dashboard/classrooms         → List classrooms (was /groups)
/dashboard/classrooms/[code]  → Classroom dashboard (was /groups/[code])
/edit/[code]                  → Project editor (unchanged)
/workspace/new                → Create project (unchanged)
```

#### Routes to Remove

```
/p/[slug]           → Remove (public project pages)
/dashboard/discover → Remove (public gallery)
/members            → Remove (public creator directory)
/collections        → Remove (public collections)
/gallery            → Remove (redirect)
```

#### New Routes

```
/onboarding/educator   → Educator setup flow
/onboarding/student    → Student setup flow
/join/[code]           → Join classroom with code
```

#### Component Changes

**Dashboard:**

- Educators see: "My Classrooms" + "Create Classroom" button
- Students see: "My Projects" + "Join Classroom" button + Enrolled Classrooms

**Classroom Dashboard (refactor Group dashboard):**

- Educator view: All student projects, analytics, export
- Student view: Own project + classmates (if visibility allows)

**Settings:**

- Add role display
- Add classroom management for educators

**Navigation:**

- Remove "Discover" link
- Add "Classrooms" link
- Remove "Publish" from project editor

### Phase 5: Migration Script

```typescript
// scripts/privatize-all-projects.ts

async function migrateToPrivate() {
  // 1. Find all public projects
  const publicProjects = await getDocs(
    query(collection(db, "workspaces"), where("isPublic", "==", true)),
  );

  // 2. Set isPublic = false for all
  const batch = writeBatch(db);
  publicProjects.forEach((doc) => {
    batch.update(doc.ref, {
      isPublic: false,
      publishedAt: deleteField(),
      slug: deleteField(),
      publishTrack: deleteField(),
      _archivedAt: serverTimestamp(),
      _wasPublic: true,
    });
  });
  await batch.commit();

  // 3. Rename groups → classrooms collection
  // (or just update service to use new collection name)

  // 4. Notify existing users of change
  // (email or in-app notification)
}
```

---

## File Changes Summary

### New Files

```
src/services/classroomService.ts        # Refactored from groupService
src/stores/classroomStore.ts            # Refactored from groupStore
app/(app)/dashboard/classrooms/         # Refactored from groups/
app/join/[code]/page.tsx                # Join classroom page
app/onboarding/educator/page.tsx        # Educator setup
app/onboarding/student/page.tsx         # Student setup
scripts/privatize-all-projects.ts       # Migration script
```

### Modified Files

```
src/types/index.ts                      # Add Classroom types, update User
firestore.rules                         # Add classroom access rules
src/stores/authStore.ts                 # Add role handling
src/components/navigation/              # Remove discover, add classrooms
app/(app)/dashboard/page.tsx            # Role-based dashboard
app/(app)/dashboard/settings/           # Add role & classroom management
middleware.ts                           # Remove public route handling
```

### Removed Files/Routes

```
app/(public)/p/[slug]/                  # Public project pages
app/(app)/dashboard/discover/           # Public gallery
app/(public)/members/                   # Public creator directory
app/(public)/collections/               # Public collections
src/components/workspace/publishing/    # Publish flow (archive or simplify)
```

---

## Timeline Estimate

| Phase     | Description        | Estimate     |
| --------- | ------------------ | ------------ |
| 1         | Data Model Updates | 1 day        |
| 2         | Service Layer      | 2 days       |
| 3         | Firestore Rules    | 1 day        |
| 4         | UI/UX Changes      | 3-4 days     |
| 5         | Migration Script   | 0.5 day      |
| 6         | Testing & QA       | 2 days       |
| **Total** |                    | **~10 days** |

---

## Open Questions

1. **What happens to users without a classroom?**
   - Can users still create projects outside classrooms?
   - Or must all projects be in a classroom?

2. **Educator verification?**
   - Anyone can sign up as educator?
   - Or require .edu email / manual verification?

3. **Pricing model?**
   - Free for students?
   - Paid for educators/institutions?
   - Per-classroom pricing?

4. **Existing group data?**
   - Migrate groups → classrooms?
   - Or start fresh?

---

## Success Metrics

- Educators creating classrooms
- Students joining via codes
- Projects per classroom
- Educator return rate
- Canvas completion rates within classrooms
