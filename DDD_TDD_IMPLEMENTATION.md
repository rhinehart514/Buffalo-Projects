# Buffalo Projects - DDD + TDD Implementation Guide

## ✅ Completed Setup

### 1. Testing Infrastructure
- **Vitest** configured with React Testing Library
- **Test Scripts**:
  - `npm test` - Run tests in watch mode
  - `npm run test:ui` - Visual test UI
  - `npm run test:coverage` - Coverage reports
- **Test Setup**: Automatic cleanup, mocked browser APIs

### 2. shadcn/ui Component Library
- ✅ Installed with Radix UI primitives
- ✅ Configured Tailwind CSS with design tokens
- ✅ Dark mode support
- ✅ CSS variables for theming
- ✅ Button component ready

### 3. Domain-Driven Design Architecture

#### Directory Structure
```
src/
├── domain/                    # Pure business logic
│   ├── workspace/
│   │   ├── entities/         # Workspace entity
│   │   ├── value-objects/    # Domain concepts
│   │   ├── repositories/     # Repository interfaces
│   │   └── services/         # Domain services
│   ├── projects/             # (Future)
│   ├── pivots/              # (Future)
│   └── shared/
│       └── value-objects/    # ProjectCode
├── infrastructure/           # (Next step)
│   └── repositories/        # Firebase implementations
├── application/             # (Next step)
│   └── use-cases/          # Application services
└── presentation/            # React components
    └── components/
```

#### Implemented Domain Models

##### **ProjectCode Value Object** ✅
- Immutable identifier (BUF-XXXX format)
- Self-validating
- 100% test coverage (7 tests passing)

##### **Workspace Entity** ✅
- Aggregate root for workspace context
- Business rules enforced
- Canvas state management
- Version control
- Journal entries
- Public/private visibility
- 100% test coverage (9 tests passing)

##### **WorkspaceService** ✅
- Domain service for workspace operations
- Pivot detection algorithm (Jaccard similarity)
- Repository pattern integration
- 100% test coverage (6 tests passing)

## 🎯 DDD Principles Applied

### 1. **Bounded Contexts**
- **Workspace Context**: Project management, canvas, versions
- **Projects Context**: Public projects, discovery (future)
- **Pivots Context**: Change tracking, analysis (future)

### 2. **Entities vs Value Objects**
- **Entities**: Workspace (has identity, mutable state)
- **Value Objects**: ProjectCode (immutable, equality by value)

### 3. **Repository Pattern**
- `IWorkspaceRepository` interface in domain
- Implementation in infrastructure (Firebase)
- Domain layer has zero infrastructure dependencies

### 4. **Domain Services**
- `WorkspaceService` for cross-entity business logic
- Pivot detection algorithm
- Workspace lifecycle management

## 📊 Test Coverage

```
✓ ProjectCode Value Object       7/7 tests
✓ Workspace Entity               9/9 tests
✓ WorkspaceService              6/6 tests
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Total Domain Tests:             22/22 ✅
```

## 🚀 Next Steps

### Phase 1: Infrastructure Layer
```typescript
// src/infrastructure/repositories/FirebaseWorkspaceRepository.ts
export class FirebaseWorkspaceRepository implements IWorkspaceRepository {
  async findByCode(code: ProjectCode): Promise<Workspace | null> {
    const snapshot = await getDoc(doc(db, 'workspaces', code.value));
    if (!snapshot.exists()) return null;
    return Workspace.fromDTO(snapshot.data());
  }
  // ... implement other methods
}
```

### Phase 2: Application Layer
```typescript
// src/application/use-cases/CreateWorkspaceUseCase.ts
export class CreateWorkspaceUseCase {
  constructor(
    private workspaceService: WorkspaceService,
    private analyticsService: AnalyticsService
  ) {}

  async execute(data: CreateWorkspaceDTO): Promise<Workspace> {
    const workspace = await this.workspaceService.createWorkspace(data);
    await this.analyticsService.trackWorkspaceCreated(workspace);
    return workspace;
  }
}
```

### Phase 3: Update Zustand Store
```typescript
// src/stores/workspaceStore.ts
import { WorkspaceService } from '@domain/workspace/services/WorkspaceService';
import { FirebaseWorkspaceRepository } from '@infrastructure/repositories/FirebaseWorkspaceRepository';

const repository = new FirebaseWorkspaceRepository();
const workspaceService = new WorkspaceService(repository);

export const useWorkspaceStore = create<WorkspaceStore>((set, get) => ({
  createWorkspace: async (data) => {
    const workspace = await workspaceService.createWorkspace(data);
    set({ workspace });
    return workspace;
  },
  // ... other methods
}));
```

### Phase 4: Presentation Layer (shadcn/ui)
```tsx
// src/components/workspace/CreateWorkspaceForm.tsx
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useWorkspaceStore } from '@stores/workspaceStore';

export function CreateWorkspaceForm() {
  const createWorkspace = useWorkspaceStore(s => s.createWorkspace);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await createWorkspace({
      projectName: name,
      description: desc
    });
  };

  return (
    <form onSubmit={handleSubmit}>
      <Input placeholder="Project Name" />
      <Button type="submit">Create Workspace</Button>
    </form>
  );
}
```

## 🎨 Design Patterns Used

1. **Repository Pattern**: Abstract data access
2. **Factory Pattern**: `Workspace.create()`, `ProjectCode.generate()`
3. **Value Object Pattern**: Immutable `ProjectCode`
4. **Service Pattern**: `WorkspaceService` for domain logic
5. **DTO Pattern**: `toDTO()` / `fromDTO()` for persistence

## 🔧 Commands

```bash
# Run all tests
npm test

# Run specific domain tests
npm test -- src/domain

# Run with UI
npm run test:ui

# Generate coverage
npm run test:coverage

# Development
npm run dev

# Type checking
npm run type-check
```

## 📚 Key Learnings

### TDD Benefits Observed:
1. **Clear Requirements**: Tests document expected behavior
2. **Refactor Confidence**: Change code without breaking features
3. **Design Feedback**: Tests reveal design issues early
4. **Living Documentation**: Tests show how to use the domain

### DDD Benefits Observed:
1. **Business Logic Isolation**: Pure domain models
2. **Testability**: No infrastructure in tests
3. **Flexibility**: Easy to swap repositories (Firebase → Supabase)
4. **Team Communication**: Ubiquitous language in code

## 🎯 Success Metrics

- ✅ Zero infrastructure dependencies in domain layer
- ✅ 100% test coverage on critical business logic
- ✅ Type-safe end-to-end
- ✅ Fast test execution (<2s for 22 tests)
- ✅ Easy to extend (add new domains/features)

## 📖 Further Reading

- [Domain-Driven Design by Eric Evans](https://www.domainlanguage.com/ddd/)
- [Test-Driven Development by Kent Beck](https://www.amazon.com/Test-Driven-Development-Kent-Beck/dp/0321146530)
- [Vitest Documentation](https://vitest.dev)
- [shadcn/ui Documentation](https://ui.shadcn.com)

---

**Built with:** React 19 + TypeScript + Vite + Vitest + shadcn/ui + Firebase
**Architecture:** Domain-Driven Design + Test-Driven Development
**Status:** ✅ Foundation Complete - Ready for Production Implementation
