# BuffaloProjects.com - Project Documentation

## Vision
BuffaloProjects.com is Buffalo's complete entrepreneurial resource hub, combining curated local resources with persistent workspace tools for developing business ideas over time. It serves as the central directory for Buffalo's startup ecosystem while providing practical tools for entrepreneurs to develop and track their ventures.

## Core Value Proposition
- **For Buffalo Entrepreneurs**: One-stop hub for all local resources, funding, networking, and workspace options
- **For Students**: Free workspace tools to develop business ideas with academic integration
- **For the Community**: Showcase of Buffalo's entrepreneurial activity and innovation
- **For Educators**: Class management tools to track student progress and projects

## MVP Features

### Phase 1 - Core Workspace (Week 1-2)
1. **Homepage**
   - Value proposition clarity
   - Code entry field (existing users)
   - "Start New Project" button
   - Featured public projects (3-5 examples)

2. **Code-Based Access System**
   - Generate unique codes (BUF-XXXX format)
   - No user accounts required
   - LocalStorage persistence
   - Code recovery mechanism

3. **Private Workspace**
   - Project name and description
   - Business Model Canvas (existing tool)
   - Auto-save functionality
   - Version history
   - Basic pivot detection

### Phase 2 - Enhanced Features (Week 3-4)
1. **Pivot Tracking**
   - Automatic detection of major changes
   - Visual timeline of pivots
   - AI analysis of pivot patterns
   - Optional notes on why pivoted

2. **Project Journal**
   - Simple note-taking for ideas
   - Timestamp entries
   - Link to specific BMC versions

3. **Public Projects Directory**
   - Simple gallery view
   - Project cards with links
   - Category filters
   - Search functionality

### Phase 3 - Community Features (Week 5-6)
1. **Project Sharing**
   - Toggle project to public
   - Add external project link
   - Share pivot story (optional)

2. **Discovery Features**
   - Browse by category
   - Recent projects
   - Most pivoted projects
   - Success stories

## Tech Stack

### Current Stack (Keep)
- **Frontend**: React 19 + TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS (via CDN currently)
- **AI Integration**: Google Gemini API
- **Storage**: LocalStorage (MVP phase)

### Required Additions
- **Routing**: React Router v6
- **State Management**: Zustand (lightweight, perfect for this)
- **Icons**: Keep current custom icons
- **Code Generation**: nanoid for BUF-XXXX codes
- **Date Handling**: date-fns

### Future Considerations
- **Backend**: Supabase or Firebase (when ready to scale)
- **Analytics**: Posthog or Plausible
- **Deployment**: Vercel or Netlify

## Project Structure
```
buffalo-projects/
├── src/
│   ├── pages/
│   │   ├── Home.tsx
│   │   ├── Workspace.tsx
│   │   ├── Projects.tsx
│   │   └── About.tsx
│   ├── components/
│   │   ├── workspace/
│   │   │   ├── BusinessModelCanvas.tsx
│   │   │   ├── ProjectJournal.tsx
│   │   │   ├── PivotTimeline.tsx
│   │   │   └── WorkspaceHeader.tsx
│   │   ├── projects/
│   │   │   ├── ProjectCard.tsx
│   │   │   └── ProjectFilters.tsx
│   │   └── common/
│   │       ├── Layout.tsx
│   │       └── CodeEntry.tsx
│   ├── services/
│   │   ├── workspaceService.ts
│   │   ├── pivotService.ts
│   │   └── geminiService.ts (existing)
│   ├── stores/
│   │   └── workspaceStore.ts
│   ├── types/
│   │   └── index.ts
│   └── utils/
│       └── codeGenerator.ts
```

## Data Models

```typescript
interface Workspace {
  code: string;           // "BUF-X7K9"
  projectName: string;
  description: string;
  createdAt: string;
  lastModified: string;
  isPublic: boolean;
  publicLink?: string;
  
  // Tool states
  bmcData: CanvasState;
  journal: JournalEntry[];
  
  // Versioning
  versions: Version[];
  pivots: Pivot[];
}

interface Version {
  id: string;
  timestamp: string;
  bmcData: CanvasState;
  snapshot: string;       // Brief description
}

interface Pivot {
  id: string;
  date: string;
  fromVersion: string;
  toVersion: string;
  fields: string[];       // Which BMC fields changed
  magnitude: 'minor' | 'major' | 'complete';
  userNotes?: string;
  aiAnalysis?: string;
}

interface JournalEntry {
  id: string;
  timestamp: string;
  content: string;
  linkedVersion?: string;
}
```

## Implementation Plan

### Week 1: Foundation
- [ ] Set up routing structure
- [ ] Create homepage with code entry
- [ ] Implement code generation system
- [ ] Build workspace container
- [ ] Integrate existing BMC into workspace
- [ ] Set up LocalStorage persistence

### Week 2: Core Features  
- [ ] Add version tracking
- [ ] Implement auto-save
- [ ] Create pivot detection algorithm
- [ ] Build project journal component
- [ ] Add workspace settings

### Week 3: Public Features
- [ ] Create projects directory page
- [ ] Build project card components
- [ ] Implement public/private toggle
- [ ] Add search and filters

### Week 4: Polish & Launch
- [ ] Refine UI/UX
- [ ] Add loading states
- [ ] Error handling
- [ ] Mobile responsiveness
- [ ] Deploy to production

## Success Metrics
- **Retention**: Users returning with their code after 1 week
- **Engagement**: Average number of versions per project
- **Growth**: New projects created per week
- **Value**: Projects that go from private to public
- **Impact**: Documented pivots and learnings

## Future Roadmap
1. **Additional Tools**: Lean Canvas, Pitch Deck Builder, Customer Interview Guide
2. **Backend Migration**: Move from LocalStorage to database
3. **User Accounts**: Optional layer for cross-device sync
4. **Team Collaboration**: Multiple people working on same project
5. **Buffalo Network**: Connect with mentors, investors, other founders
6. **Analytics Dashboard**: Track Buffalo's entrepreneurship pulse

## Development Commands
```bash
# Start development
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Environment Variables
```env
VITE_GEMINI_API_KEY=your_api_key_here
```

## Key Decisions
1. **No user accounts initially** - Reduce friction, use codes instead
2. **LocalStorage for MVP** - Fast to implement, migrate later
3. **Public projects are just links** - Don't host actual projects
4. **Buffalo branded but open** - Anyone can use, Buffalo identity
5. **Focus on persistence** - Core value is remembering context

## Contact
Created for Buffalo entrepreneurs, by Buffalo entrepreneurs.
Questions? [Contact info]