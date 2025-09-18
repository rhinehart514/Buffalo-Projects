# Buffalo Projects - Technical Specification
*Backend Implementation Blueprint*

## Database Schema Design

### **Core Tables**

#### **users**
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Profile Information
  display_name VARCHAR(100),
  first_name VARCHAR(50),
  last_name VARCHAR(50),
  bio TEXT,
  avatar_url TEXT,

  -- Preferences
  theme VARCHAR(20) DEFAULT 'dark',
  notifications_enabled BOOLEAN DEFAULT true,
  onboarding_completed BOOLEAN DEFAULT false,

  -- Account Status
  email_verified BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  last_login_at TIMESTAMP WITH TIME ZONE,

  -- Buffalo Community
  buffalo_connection TEXT, -- Local institution/company
  entrepreneurship_experience VARCHAR(50), -- student, first_time, serial, educator
  areas_of_interest TEXT[], -- tech, social_impact, healthcare, etc.

  -- Subscription Info
  subscription_tier VARCHAR(20) DEFAULT 'free', -- free, student, professional, institutional
  subscription_status VARCHAR(20) DEFAULT 'active',
  stripe_customer_id VARCHAR(255),
  trial_ends_at TIMESTAMP WITH TIME ZONE,

  CONSTRAINT valid_subscription_tier CHECK (subscription_tier IN ('free', 'student', 'professional', 'institutional')),
  CONSTRAINT valid_subscription_status CHECK (subscription_status IN ('active', 'past_due', 'canceled', 'trialing'))
);

-- Indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_subscription ON users(subscription_tier, subscription_status);
CREATE INDEX idx_users_buffalo ON users(buffalo_connection) WHERE buffalo_connection IS NOT NULL;
```

#### **workspaces**
```sql
CREATE TABLE workspaces (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(8) UNIQUE NOT NULL, -- BUF-XXXX format
  owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Basic Information
  project_name VARCHAR(200) NOT NULL,
  description TEXT,
  category VARCHAR(50), -- tech, social_impact, healthcare, education, etc.
  stage VARCHAR(20) DEFAULT 'idea', -- idea, research, planning, building, testing, launching, scaling

  -- Privacy & Sharing
  is_public BOOLEAN DEFAULT false,
  public_link TEXT,
  share_settings JSONB DEFAULT '{"comments": true, "analytics": false}',

  -- Class Association
  class_id UUID REFERENCES classes(id) ON DELETE SET NULL,

  -- Canvas Data (JSON storage for flexibility)
  bmc_data JSONB DEFAULT '{}',
  lean_canvas_data JSONB DEFAULT '{}',
  mvp_plan JSONB DEFAULT '{}',

  -- Collaboration
  collaborators UUID[] DEFAULT '{}', -- Array of user IDs with access
  collaboration_settings JSONB DEFAULT '{"edit_permissions": "owner_only"}',

  -- Analytics
  view_count INTEGER DEFAULT 0,
  like_count INTEGER DEFAULT 0,
  comment_count INTEGER DEFAULT 0,
  last_viewed_at TIMESTAMP WITH TIME ZONE,

  -- Soft Delete
  deleted_at TIMESTAMP WITH TIME ZONE,

  CONSTRAINT valid_stage CHECK (stage IN ('idea', 'research', 'planning', 'building', 'testing', 'launching', 'scaling'))
);

-- Indexes
CREATE INDEX idx_workspaces_code ON workspaces(code);
CREATE INDEX idx_workspaces_owner ON workspaces(owner_id);
CREATE INDEX idx_workspaces_class ON workspaces(class_id);
CREATE INDEX idx_workspaces_public ON workspaces(is_public) WHERE is_public = true;
CREATE INDEX idx_workspaces_category ON workspaces(category);
CREATE INDEX idx_workspaces_updated ON workspaces(updated_at DESC);

-- Full-text search
CREATE INDEX idx_workspaces_search ON workspaces
USING gin(to_tsvector('english', project_name || ' ' || COALESCE(description, '')));
```

#### **workspace_versions**
```sql
CREATE TABLE workspace_versions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID REFERENCES users(id),

  -- Version Data
  snapshot_data JSONB NOT NULL, -- Complete workspace state at this version
  change_summary TEXT,
  change_type VARCHAR(20) DEFAULT 'manual', -- manual, auto_save, pivot, import

  -- Pivot Detection
  is_pivot BOOLEAN DEFAULT false,
  pivot_magnitude VARCHAR(20), -- minor, major, complete
  pivot_fields TEXT[], -- Which fields changed significantly

  CONSTRAINT valid_change_type CHECK (change_type IN ('manual', 'auto_save', 'pivot', 'import')),
  CONSTRAINT valid_pivot_magnitude CHECK (pivot_magnitude IN ('minor', 'major', 'complete'))
);

-- Indexes
CREATE INDEX idx_versions_workspace ON workspace_versions(workspace_id, version_number DESC);
CREATE INDEX idx_versions_created ON workspace_versions(created_at DESC);
CREATE INDEX idx_versions_pivots ON workspace_versions(workspace_id) WHERE is_pivot = true;
```

#### **journal_entries**
```sql
CREATE TABLE journal_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Entry Content
  title VARCHAR(200),
  content TEXT NOT NULL,
  entry_type VARCHAR(20) DEFAULT 'reflection', -- reflection, insight, update, milestone, challenge

  -- Linking
  linked_version_id UUID REFERENCES workspace_versions(id),
  tags TEXT[] DEFAULT '{}',

  -- Visibility
  is_private BOOLEAN DEFAULT false, -- Can be private even in public workspaces

  CONSTRAINT valid_entry_type CHECK (entry_type IN ('reflection', 'insight', 'update', 'milestone', 'challenge'))
);

-- Indexes
CREATE INDEX idx_journal_workspace ON journal_entries(workspace_id, created_at DESC);
CREATE INDEX idx_journal_author ON journal_entries(author_id);
CREATE INDEX idx_journal_tags ON journal_entries USING gin(tags);
```

#### **documents**
```sql
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- File Information
  filename VARCHAR(255) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  file_type VARCHAR(10) NOT NULL, -- pdf, docx, txt, md, iframe
  file_size INTEGER NOT NULL,
  storage_path TEXT NOT NULL, -- Supabase storage path

  -- Content Extraction
  extracted_text TEXT,
  content_preview TEXT, -- First 200 chars
  ai_summary TEXT,
  auto_tags TEXT[] DEFAULT '{}',

  -- Processing Status
  processing_status VARCHAR(20) DEFAULT 'pending', -- pending, processing, completed, failed
  processing_error TEXT,

  -- For iframe embeds
  iframe_url TEXT,
  iframe_type VARCHAR(20), -- framer, figma, youtube, etc.
  iframe_metadata JSONB DEFAULT '{}',

  CONSTRAINT valid_processing_status CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed'))
);

-- Indexes
CREATE INDEX idx_documents_workspace ON documents(workspace_id, created_at DESC);
CREATE INDEX idx_documents_type ON documents(file_type);
CREATE INDEX idx_documents_status ON documents(processing_status);
```

#### **context_notes**
```sql
CREATE TABLE context_notes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Note Content
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  category VARCHAR(30) DEFAULT 'general', -- research, insight, competitor, customer, market, strategy, technical, feature

  -- Organization
  tags TEXT[] DEFAULT '{}',
  priority INTEGER DEFAULT 3, -- 1 (high) to 5 (low)

  -- Linking
  linked_document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
  linked_version_id UUID REFERENCES workspace_versions(id) ON DELETE SET NULL,

  -- Status
  is_archived BOOLEAN DEFAULT false,

  CONSTRAINT valid_category CHECK (category IN ('research', 'insight', 'competitor', 'customer', 'market', 'strategy', 'technical', 'feature', 'general')),
  CONSTRAINT valid_priority CHECK (priority BETWEEN 1 AND 5)
);

-- Indexes
CREATE INDEX idx_context_notes_workspace ON context_notes(workspace_id, created_at DESC);
CREATE INDEX idx_context_notes_category ON context_notes(category);
CREATE INDEX idx_context_notes_tags ON context_notes USING gin(tags);
```

### **Education Tables**

#### **classes**
```sql
CREATE TABLE classes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  class_code VARCHAR(20) UNIQUE NOT NULL, -- BUF-CLASS-XXXX format
  teacher_code VARCHAR(15) UNIQUE NOT NULL, -- BUF-TEACH-XXXX format
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Class Information
  name VARCHAR(200) NOT NULL,
  description TEXT,
  instructor_name VARCHAR(100) NOT NULL,
  institution VARCHAR(100) DEFAULT 'University at Buffalo',
  semester VARCHAR(20) NOT NULL, -- Fall 2024, Spring 2025, etc.
  year INTEGER NOT NULL,

  -- Settings
  is_active BOOLEAN DEFAULT true,
  allow_public_projects BOOLEAN DEFAULT true,
  require_project_submission BOOLEAN DEFAULT false,
  max_projects_per_student INTEGER DEFAULT 3,

  -- Dates
  start_date DATE,
  end_date DATE,

  -- Analytics Cache
  last_analytics_update TIMESTAMP WITH TIME ZONE,
  cached_analytics JSONB DEFAULT '{}'
);

-- Indexes
CREATE INDEX idx_classes_code ON classes(class_code);
CREATE INDEX idx_classes_teacher ON classes(teacher_code);
CREATE INDEX idx_classes_active ON classes(is_active) WHERE is_active = true;
CREATE INDEX idx_classes_semester ON classes(semester, year);
```

#### **assignments**
```sql
CREATE TABLE assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Assignment Details
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  due_date TIMESTAMP WITH TIME ZONE,
  max_score INTEGER DEFAULT 100,

  -- Requirements
  requirements JSONB NOT NULL DEFAULT '[]', -- Array of requirement objects
  is_required BOOLEAN DEFAULT true,

  -- Status
  is_published BOOLEAN DEFAULT false,
  published_at TIMESTAMP WITH TIME ZONE
);

-- Indexes
CREATE INDEX idx_assignments_class ON assignments(class_id, due_date);
CREATE INDEX idx_assignments_published ON assignments(is_published) WHERE is_published = true;
```

#### **student_submissions**
```sql
CREATE TABLE student_submissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  assignment_id UUID REFERENCES assignments(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  student_id UUID REFERENCES users(id) ON DELETE CASCADE,
  submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Submission Details
  version_id UUID REFERENCES workspace_versions(id),
  submission_notes TEXT,

  -- Grading
  status VARCHAR(20) DEFAULT 'submitted', -- submitted, graded, late, missing
  score INTEGER,
  feedback TEXT,
  graded_at TIMESTAMP WITH TIME ZONE,
  graded_by UUID REFERENCES users(id),

  CONSTRAINT valid_status CHECK (status IN ('submitted', 'graded', 'late', 'missing'))
);

-- Indexes
CREATE INDEX idx_submissions_assignment ON student_submissions(assignment_id);
CREATE INDEX idx_submissions_student ON student_submissions(student_id);
CREATE INDEX idx_submissions_workspace ON student_submissions(workspace_id);
```

### **Community Tables**

#### **workspace_interactions**
```sql
CREATE TABLE workspace_interactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Interaction Details
  interaction_type VARCHAR(20) NOT NULL, -- view, like, share, comment
  metadata JSONB DEFAULT '{}', -- Additional context (e.g., referrer for views)

  -- Unique constraint for likes (one per user per workspace)
  CONSTRAINT unique_user_workspace_like UNIQUE (workspace_id, user_id, interaction_type)
  DEFERRABLE INITIALLY DEFERRED
);

-- Indexes
CREATE INDEX idx_interactions_workspace ON workspace_interactions(workspace_id, interaction_type);
CREATE INDEX idx_interactions_user ON workspace_interactions(user_id);
CREATE INDEX idx_interactions_recent ON workspace_interactions(created_at DESC);
```

#### **comments**
```sql
CREATE TABLE comments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Comment Content
  content TEXT NOT NULL,
  parent_comment_id UUID REFERENCES comments(id) ON DELETE CASCADE, -- For threading

  -- Context
  context_type VARCHAR(20) DEFAULT 'general', -- general, canvas_block, journal_entry, document
  context_reference VARCHAR(100), -- ID or identifier for the specific context

  -- Moderation
  is_flagged BOOLEAN DEFAULT false,
  is_hidden BOOLEAN DEFAULT false,
  moderated_by UUID REFERENCES users(id),
  moderation_reason TEXT,

  CONSTRAINT valid_context_type CHECK (context_type IN ('general', 'canvas_block', 'journal_entry', 'document'))
);

-- Indexes
CREATE INDEX idx_comments_workspace ON comments(workspace_id, created_at DESC);
CREATE INDEX idx_comments_author ON comments(author_id);
CREATE INDEX idx_comments_parent ON comments(parent_comment_id);
```

### **Billing Tables**

#### **subscriptions**
```sql
CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Stripe Information
  stripe_subscription_id VARCHAR(255) UNIQUE,
  stripe_price_id VARCHAR(255) NOT NULL,
  stripe_customer_id VARCHAR(255) NOT NULL,

  -- Subscription Details
  tier VARCHAR(20) NOT NULL, -- student, professional, institutional
  status VARCHAR(20) NOT NULL, -- active, past_due, canceled, trialing
  current_period_start TIMESTAMP WITH TIME ZONE,
  current_period_end TIMESTAMP WITH TIME ZONE,
  trial_end TIMESTAMP WITH TIME ZONE,

  -- Usage Tracking
  workspace_limit INTEGER NOT NULL DEFAULT 3,
  storage_limit_mb INTEGER NOT NULL DEFAULT 10,
  ai_credits_limit INTEGER NOT NULL DEFAULT 100,
  ai_credits_used INTEGER DEFAULT 0,

  -- Billing
  cancel_at_period_end BOOLEAN DEFAULT false,
  canceled_at TIMESTAMP WITH TIME ZONE,

  CONSTRAINT valid_tier CHECK (tier IN ('student', 'professional', 'institutional')),
  CONSTRAINT valid_status CHECK (status IN ('active', 'past_due', 'canceled', 'trialing'))
);

-- Indexes
CREATE INDEX idx_subscriptions_user ON subscriptions(user_id);
CREATE INDEX idx_subscriptions_stripe ON subscriptions(stripe_subscription_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
```

#### **usage_metrics**
```sql
CREATE TABLE usage_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Usage Data
  workspaces_count INTEGER DEFAULT 0,
  storage_used_mb INTEGER DEFAULT 0,
  ai_credits_used INTEGER DEFAULT 0,
  api_calls_count INTEGER DEFAULT 0,

  -- Period tracking
  metric_date DATE NOT NULL,

  -- Unique constraint to prevent duplicate daily records
  CONSTRAINT unique_user_date UNIQUE (user_id, metric_date)
);

-- Indexes
CREATE INDEX idx_usage_metrics_user_date ON usage_metrics(user_id, metric_date DESC);
CREATE INDEX idx_usage_metrics_date ON usage_metrics(metric_date);
```

---

## API Specification

### **Authentication Endpoints**

#### **POST /api/auth/register**
```typescript
interface RegisterRequest {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  buffaloConnection?: string;
  experienceLevel?: 'student' | 'first_time' | 'serial' | 'educator';
}

interface RegisterResponse {
  user: User;
  session: Session;
  workspace?: Workspace; // If migrating from localStorage
}
```

#### **POST /api/auth/login**
```typescript
interface LoginRequest {
  email: string;
  password: string;
}

interface LoginResponse {
  user: User;
  session: Session;
  migrationNeeded?: boolean; // If localStorage data exists
}
```

#### **POST /api/auth/migrate**
```typescript
interface MigrateRequest {
  localStorageData: {
    workspaces: Workspace[];
    recentProjects: string[];
    userProfile?: any;
  };
}

interface MigrateResponse {
  migratedWorkspaces: Workspace[];
  errors?: string[];
}
```

### **Workspace Endpoints**

#### **GET /api/workspaces**
```typescript
interface GetWorkspacesRequest {
  limit?: number;
  offset?: number;
  category?: string;
  stage?: string;
  search?: string;
  includePublic?: boolean;
}

interface GetWorkspacesResponse {
  workspaces: WorkspaceWithStats[];
  total: number;
  hasMore: boolean;
}
```

#### **POST /api/workspaces**
```typescript
interface CreateWorkspaceRequest {
  projectName: string;
  description?: string;
  category?: string;
  classCode?: string;
  initialData?: {
    documents?: File[];
    contextNotes?: ContextNote[];
    bmcData?: Partial<CanvasState>;
  };
}

interface CreateWorkspaceResponse {
  workspace: Workspace;
  recommendations?: {
    nextTool: string;
    suggestedActions: string[];
  };
}
```

#### **PUT /api/workspaces/:code**
```typescript
interface UpdateWorkspaceRequest {
  projectName?: string;
  description?: string;
  category?: string;
  stage?: string;
  bmcData?: CanvasState;
  leanCanvasData?: LeanCanvasData;
  mvpPlan?: MVPPlan;
  isPublic?: boolean;
  shareSettings?: ShareSettings;
  createVersion?: boolean;
  versionNote?: string;
}

interface UpdateWorkspaceResponse {
  workspace: Workspace;
  version?: WorkspaceVersion;
  pivotDetected?: PivotAnalysis;
  recommendations?: WorkspaceRecommendations;
}
```

#### **GET /api/workspaces/:code/versions**
```typescript
interface GetVersionsResponse {
  versions: WorkspaceVersion[];
  pivots: Pivot[];
  analytics: {
    totalVersions: number;
    pivotCount: number;
    lastMajorPivot?: string;
    evolutionScore: number; // 0-100 based on change frequency and magnitude
  };
}
```

#### **POST /api/workspaces/:code/collaborate**
```typescript
interface CollaborateRequest {
  action: 'invite' | 'remove' | 'update_permissions';
  email?: string; // For invite
  userId?: string; // For remove/update
  permissions?: {
    canEdit: boolean;
    canComment: boolean;
    canInvite: boolean;
  };
}

interface CollaborateResponse {
  collaborators: Collaborator[];
  inviteLink?: string;
}
```

### **AI Service Endpoints**

#### **POST /api/ai/analyze**
```typescript
interface AnalyzeRequest {
  workspaceCode: string;
  analysisType: 'business_model' | 'market_opportunity' | 'competitive_analysis' | 'next_steps';
  context?: {
    focusAreas?: string[];
    specificQuestions?: string[];
  };
}

interface AnalyzeResponse {
  analysis: {
    summary: string;
    insights: Insight[];
    recommendations: Recommendation[];
    confidence: number; // 0-100
  };
  creditsUsed: number;
}
```

#### **POST /api/ai/detect-pivot**
```typescript
interface DetectPivotRequest {
  workspaceCode: string;
  currentVersion: string;
  previousVersion: string;
}

interface DetectPivotResponse {
  isPivot: boolean;
  magnitude: 'minor' | 'major' | 'complete';
  changedFields: string[];
  analysis: string;
  impactScore: number; // 0-100
  recommendations: string[];
}
```

### **Class Management Endpoints**

#### **POST /api/classes**
```typescript
interface CreateClassRequest {
  name: string;
  description?: string;
  instructorName: string;
  institution?: string;
  semester: string;
  year: number;
  startDate?: string;
  endDate?: string;
  settings: {
    allowPublicProjects: boolean;
    requireProjectSubmission: boolean;
    maxProjectsPerStudent: number;
  };
}

interface CreateClassResponse {
  class: ClassWorkspace;
  teacherCode: string;
  classCode: string;
}
```

#### **GET /api/classes/:code/analytics**
```typescript
interface ClassAnalyticsResponse {
  summary: {
    totalStudents: number;
    activeStudents: number;
    totalProjects: number;
    averageProgress: number;
  };
  engagement: {
    dailyActivity: { date: string; count: number }[];
    toolUsage: { tool: string; usage: number }[];
    pivotDistribution: { magnitude: string; count: number }[];
  };
  students: {
    projectCode: string;
    progress: number;
    lastActive: string;
    assignmentCompletion: number;
  }[];
  recommendations: string[];
}
```

### **Real-time WebSocket Events**

#### **Workspace Collaboration**
```typescript
interface WebSocketEvents {
  // Joining/Leaving
  'workspace:join': { workspaceCode: string; user: User };
  'workspace:leave': { workspaceCode: string; userId: string };

  // Real-time Editing
  'workspace:canvas_update': {
    workspaceCode: string;
    field: string;
    value: string;
    userId: string;
  };

  'workspace:cursor_position': {
    workspaceCode: string;
    userId: string;
    field: string;
    position: number;
  };

  // Comments and Interactions
  'workspace:new_comment': { workspaceCode: string; comment: Comment };
  'workspace:comment_update': { workspaceCode: string; comment: Comment };
  'workspace:like': { workspaceCode: string; userId: string };

  // Notifications
  'user:notification': {
    type: 'mention' | 'comment' | 'share' | 'assignment';
    data: any;
  };
}
```

---

## Security & Privacy

### **Row Level Security (RLS) Policies**

#### **Workspaces**
```sql
-- Users can only see their own workspaces or public ones
CREATE POLICY "Workspace access" ON workspaces FOR SELECT USING (
  owner_id = auth.uid()
  OR is_public = true
  OR auth.uid() = ANY(collaborators)
  OR EXISTS (
    SELECT 1 FROM classes c
    WHERE c.id = workspaces.class_id
    AND c.teacher_code IN (
      SELECT teacher_code FROM user_class_permissions
      WHERE user_id = auth.uid()
    )
  )
);

-- Users can only update their own workspaces or ones they collaborate on
CREATE POLICY "Workspace update" ON workspaces FOR UPDATE USING (
  owner_id = auth.uid()
  OR auth.uid() = ANY(collaborators)
);
```

#### **Documents**
```sql
-- Document access follows workspace access
CREATE POLICY "Document access" ON documents FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM workspaces w
    WHERE w.id = documents.workspace_id
    AND (
      w.owner_id = auth.uid()
      OR w.is_public = true
      OR auth.uid() = ANY(w.collaborators)
    )
  )
);
```

### **Data Protection**

#### **Encryption**
- **At Rest**: All sensitive data encrypted using AES-256
- **In Transit**: TLS 1.3 for all API communication
- **File Storage**: Server-side encryption for all uploaded documents

#### **Privacy Controls**
- **Data Anonymization**: Remove PII from analytics and crash reports
- **Right to Deletion**: Complete data removal within 30 days
- **Data Export**: JSON export of all user data
- **Consent Management**: Granular privacy settings per user

#### **Compliance**
- **FERPA**: Educational records protection for class data
- **GDPR**: EU privacy compliance for international users
- **SOC 2**: Security audit and compliance certification

---

## Performance Optimization

### **Database Optimization**

#### **Indexing Strategy**
```sql
-- Composite indexes for common queries
CREATE INDEX idx_workspaces_user_updated ON workspaces(owner_id, updated_at DESC);
CREATE INDEX idx_versions_workspace_number ON workspace_versions(workspace_id, version_number DESC);

-- Partial indexes for frequent filters
CREATE INDEX idx_public_workspaces ON workspaces(updated_at DESC) WHERE is_public = true;
CREATE INDEX idx_active_classes ON classes(semester, year) WHERE is_active = true;

-- Full-text search optimization
CREATE INDEX idx_workspace_search ON workspaces
USING gin(to_tsvector('english', project_name || ' ' || COALESCE(description, '')));
```

#### **Query Optimization**
- **Pagination**: Cursor-based pagination for large datasets
- **Eager Loading**: Join queries to minimize N+1 problems
- **Caching**: Redis for frequently accessed data
- **Read Replicas**: Separate read/write database instances

### **API Performance**

#### **Caching Strategy**
```typescript
interface CacheStrategy {
  // User session data
  'user:session': { ttl: 3600, strategy: 'write-through' };

  // Workspace data
  'workspace:public': { ttl: 1800, strategy: 'cache-aside' };
  'workspace:private': { ttl: 300, strategy: 'write-through' };

  // Analytics data
  'analytics:class': { ttl: 3600, strategy: 'write-behind' };
  'analytics:platform': { ttl: 7200, strategy: 'refresh-ahead' };
}
```

#### **Rate Limiting**
```typescript
interface RateLimits {
  // Authentication
  'auth:login': { limit: 5, window: 900 }; // 5 attempts per 15 minutes
  'auth:register': { limit: 3, window: 3600 }; // 3 registrations per hour

  // API usage
  'api:workspace_update': { limit: 100, window: 3600 }; // 100 updates per hour
  'api:ai_analysis': { limit: 50, window: 3600 }; // 50 AI calls per hour

  // File uploads
  'upload:document': { limit: 20, window: 3600 }; // 20 uploads per hour
}
```

### **Frontend Optimization**

#### **Code Splitting**
```typescript
// Route-based splitting
const WorkspaceOptimized = lazy(() => import('./pages/WorkspaceOptimized'));
const TeacherDashboard = lazy(() => import('./pages/TeacherDashboard'));

// Component-based splitting
const AIContextHub = lazy(() => import('./components/workspace/AIContextHub'));
const BusinessModelCanvas = lazy(() => import('./components/tools/BusinessModelCanvas'));
```

#### **Data Loading**
```typescript
// React Query configuration
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
      retry: 3,
      refetchOnWindowFocus: false,
    },
  },
});

// Prefetching strategy
const prefetchWorkspaceData = async (workspaceCode: string) => {
  await Promise.all([
    queryClient.prefetchQuery(['workspace', workspaceCode]),
    queryClient.prefetchQuery(['workspace-versions', workspaceCode]),
    queryClient.prefetchQuery(['workspace-analytics', workspaceCode]),
  ]);
};
```

---

## Monitoring & Analytics

### **Application Monitoring**

#### **Error Tracking**
```typescript
// Sentry configuration
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
  beforeSend: (event) => {
    // Filter out sensitive data
    if (event.user) {
      delete event.user.email;
      delete event.user.ip_address;
    }
    return event;
  },
});
```

#### **Performance Monitoring**
- **Web Vitals**: Track Core Web Vitals for all pages
- **API Latency**: Monitor response times for all endpoints
- **Database Performance**: Query execution time and connection pool metrics
- **Error Rates**: Track 4xx/5xx response rates and error patterns

### **Business Analytics**

#### **User Behavior Tracking**
```typescript
// PostHog events
interface AnalyticsEvents {
  'workspace_created': { category: string; source: string };
  'tool_used': { tool: string; workspace_code: string; duration: number };
  'pivot_detected': { magnitude: string; workspace_code: string };
  'project_shared': { workspace_code: string; share_type: string };
  'assignment_submitted': { class_code: string; assignment_id: string };
}
```

#### **Key Metrics Dashboard**
- **User Acquisition**: Daily/monthly signups and activation rates
- **Engagement**: DAU/MAU, session duration, feature adoption
- **Retention**: Cohort analysis and churn rates
- **Revenue**: MRR, LTV, and conversion funnel metrics
- **Educational Impact**: Assignment completion, student progress

---

This technical specification provides the complete blueprint for implementing the Buffalo Projects backend infrastructure. All database schemas, API endpoints, and security policies are production-ready and can be implemented immediately.