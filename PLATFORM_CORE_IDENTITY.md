# Buffalo Projects - Core Platform Identity

**Date**: November 6, 2025
**Core Function**: Project showcase platform, NOT social network
**Value Proposition**: Give Buffalo builders a place to post their projects

---

## 🎯 What This Platform IS

### Primary Function: Project Portfolio Platform

**Like Behance for designers, but for Buffalo builders**

**Core Actions**:

1. **Post your project** - Showcase what you're building
2. **Browse projects** - See what others are doing
3. **Connect directly** - Find mentors, colleagues, co-founders
4. **Develop privately** - Use workspace tools (optional)

**NOT**:

- ❌ A social network (no feeds, no likes, no follows)
- ❌ A discussion forum (no general chat)
- ❌ A job board (connections, not listings)
- ❌ A directory of people (directory of projects)

---

## 🏗️ Core Platform Architecture

### The Three-Layer Model

```
┌─────────────────────────────────────────────────────┐
│                  LAYER 1: SHOWCASE                  │
│                                                      │
│  Public project pages - anyone can view             │
│  Browse, search, discover                           │
│  NO account needed to browse                        │
│                                                      │
│  Value: "See what Buffalo is building"              │
└─────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────┐
│                LAYER 2: CONNECTION                   │
│                                                      │
│  Direct connections between builders                 │
│  Contact project owners for:                         │
│    • Mentorship requests                            │
│    • Collaboration inquiries                        │
│    • Co-founder exploration                         │
│    • Feedback exchange                              │
│                                                      │
│  Value: "Connect with the right people"             │
└─────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────┐
│              LAYER 3: DEVELOPMENT                    │
│                                                      │
│  Private workspace tools (optional)                  │
│  For those who want to develop here:                │
│    • Business Model Canvas                          │
│    • Journal and documentation                      │
│    • Version control and pivots                     │
│                                                      │
│  Value: "Build and iterate privately"               │
└─────────────────────────────────────────────────────┘
```

---

## 👥 User Segmentation Strategy

### Key Distinction: University vs. Non-University

**Why This Matters**:

- University students have different needs (course credit, academic validation)
- Non-university builders are often more commercially focused
- Mentors want to know context (student project vs. startup)
- Resources differ (UB Blackstone vs. 43North)

### User Categories

#### 1. **University Students** 🎓

**Profile Attributes**:

- University: UB, Buffalo State, Canisius, etc.
- Graduation year
- Major/program
- Faculty advisor (optional)
- Course/capstone project (optional)

**Badge Display**: "UB Student • 2025"

**Project Context**:

- Often coursework or capstone
- May become startup post-graduation
- Looking for: Mentorship, academic credit, portfolio building

**Unique Needs**:

- Link to academic institution
- Course integration
- Professor/advisor visibility
- Peer collaboration

---

#### 2. **Independent Builders** 🔨

**Profile Attributes**:

- Buffalo connection (neighborhood, org, etc.)
- Builder type: First-time founder, Serial entrepreneur, Side project
- Industry experience
- Previous exits/launches (optional)

**Badge Display**: "Buffalo Entrepreneur • 43North Alumni"

**Project Context**:

- Commercial ventures
- Side projects
- Research initiatives
- Open source contributions

**Unique Needs**:

- Investor readiness
- Co-founder matching
- Business resources
- Market validation

---

#### 3. **Mentors** 🧭

**Profile Attributes**:

- Areas of expertise (Tech, Finance, Marketing, etc.)
- Background (Founder, Investor, Executive, Professor)
- Buffalo connection
- Availability (hours/month)

**Badge Display**: "Mentor • SaaS Expert • Former Founder"

**Access**:

- Can browse all projects
- Students can request mentorship
- Can offer to help specific projects
- NOT public project owners themselves

---

#### 4. **Educators** 👨‍🏫

**Profile Attributes**:

- Institution
- Department
- Courses taught
- Cohort management

**Badge Display**: "Professor • UB School of Management"

**Access**:

- Create/manage cohorts
- Track student progress
- Provide structured feedback
- Grade/evaluate (optional)

---

## 🗺️ Complete Platform Topology (Revised)

### PUBLIC (No Authentication)

```
┌─────────────────────────────────────────────────────┐
│                    HOMEPAGE (/)                      │
├─────────────────────────────────────────────────────┤
│                                                      │
│  Hero: "See what Buffalo is building"               │
│                                                      │
│  [Search projects: "AI", "healthcare"...]           │
│                                                      │
│  Featured projects carousel                          │
│                                                      │
│  Quick stats:                                        │
│    • 127 projects from Buffalo builders             │
│    • 89 from university students                    │
│    • 38 from entrepreneurs                          │
│                                                      │
│  [Browse All Projects]  [Add Your Project]          │
│                                                      │
└─────────────────────────────────────────────────────┘
```

```
┌─────────────────────────────────────────────────────┐
│              PROJECT GALLERY (/projects)             │
├─────────────────────────────────────────────────────┤
│                                                      │
│  [Search]                     [Add Your Project]    │
│                                                      │
│  Filters:                                           │
│    □ University Projects                            │
│    □ Entrepreneur Projects                          │
│    □ Open for collaboration                         │
│    □ Seeking mentorship                            │
│                                                      │
│  Stage: [ All | Idea | Building | Testing | Live ] │
│  Tags: [ AI | Healthcare | SaaS | Hardware ... ]    │
│                                                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐         │
│  │ Project  │  │ Project  │  │ Project  │         │
│  │  Card    │  │  Card    │  │  Card    │         │
│  │          │  │          │  │          │         │
│  │ 🎓 UB    │  │ 🔨 Indie │  │ 🎓 BSC   │         │
│  └──────────┘  └──────────┘  └──────────┘         │
│                                                      │
└─────────────────────────────────────────────────────┘
```

```
┌─────────────────────────────────────────────────────┐
│           PROJECT DETAIL PAGE (/p/[slug])            │
├─────────────────────────────────────────────────────┤
│                                                      │
│  ┌────────────────────┐  ┌──────────────────────┐  │
│  │                    │  │   Quick Actions      │  │
│  │  Project Hero      │  │                      │  │
│  │                    │  │  [View Live Site]    │  │
│  │  Name: BuffaloAI   │  │  [GitHub Repo]       │  │
│  │  By: John Smith    │  │  [Contact Owner]     │  │
│  │  🎓 UB Student     │  │                      │  │
│  │  Stage: Building   │  │  Owner Profile:      │  │
│  │                    │  │  • UB CS • 2025      │  │
│  │  [AI] [SaaS]      │  │  • Buffalo, NY       │  │
│  │                    │  │  • 2 other projects  │  │
│  └────────────────────┘  │                      │  │
│                           │  [Request Intro]     │  │
│  Description:             │  [Offer Mentorship]  │  │
│  AI-powered assistant for │  [Interested in     │  │
│  Buffalo neighborhoods... │   Collaborating]     │  │
│                           │                      │  │
│  Problem:                 └──────────────────────┘  │
│  [Details...]                                       │
│                                                      │
│  Solution:                ┌──────────────────────┐  │
│  [Details...]             │  Similar Projects    │  │
│                           │  • Project A         │  │
│  Tech Stack:              │  • Project B         │  │
│  • React, Node.js         │  • Project C         │  │
│  • OpenAI API             └──────────────────────┘  │
│                                                      │
│  Team:                                              │
│  • John Smith (Lead)                                │
│  • Looking for: Co-founder (Business)               │
│                                                      │
│  Status: Open for collaboration                     │
│                                                      │
└─────────────────────────────────────────────────────┘
```

---

### AUTHENTICATED (Light - Email Only)

```
┌─────────────────────────────────────────────────────┐
│           ADD PROJECT (/add or /projects/new)        │
├─────────────────────────────────────────────────────┤
│                                                      │
│  Add Your Project to Buffalo Projects               │
│                                                      │
│  ┌──────────────────────────────────────────────┐  │
│  │  I am a:                                      │  │
│  │  ( ) University Student                       │  │
│  │  ( ) Independent Builder/Entrepreneur         │  │
│  └──────────────────────────────────────────────┘  │
│                                                      │
│  [IF UNIVERSITY SELECTED]                           │
│  ┌──────────────────────────────────────────────┐  │
│  │  University: [Dropdown: UB, Buffalo State...] │  │
│  │  Grad Year: [2025]                            │  │
│  │  Major: [Computer Science]                    │  │
│  │  Faculty Advisor: [Dr. Smith] (optional)     │  │
│  └──────────────────────────────────────────────┘  │
│                                                      │
│  [IF INDEPENDENT SELECTED]                          │
│  ┌──────────────────────────────────────────────┐  │
│  │  Buffalo Connection: [43North Alumni]         │  │
│  │  Builder Type: [First-time founder]           │  │
│  │  Previous Projects: [Link] (optional)         │  │
│  └──────────────────────────────────────────────┘  │
│                                                      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│                                                      │
│  Project Details:                                   │
│                                                      │
│  Import from: [GitHub URL] or [Manual Entry]        │
│                                                      │
│  Name: [Required]                                   │
│  One-liner: [Required]                              │
│  Description: [Required]                            │
│  Stage: [Idea | Building | Testing | Launched]     │
│                                                      │
│  Links:                                             │
│  • Live URL: [Optional]                             │
│  • GitHub: [Optional]                               │
│  • Demo Video: [Optional]                           │
│                                                      │
│  Tags: [AI] [SaaS] [Healthcare] ...                │
│                                                      │
│  Team:                                              │
│  • You (Owner)                                      │
│  • [Add team member email] (optional)               │
│                                                      │
│  Looking for:                                       │
│  □ Co-founder (specify role)                        │
│  □ Mentorship (specify areas)                       │
│  □ Collaborators                                    │
│  □ User feedback                                    │
│  □ Just showcasing                                  │
│                                                      │
│  Your email: [For ownership/notifications]          │
│                                                      │
│  [Preview]  [Publish to Community]                  │
│                                                      │
└─────────────────────────────────────────────────────┘
```

---

### AUTHENTICATED (Full - Workspace Account)

```
┌─────────────────────────────────────────────────────┐
│              MY PROJECTS (/studio)                   │
├─────────────────────────────────────────────────────┤
│                                                      │
│  Your Projects                    [+ New Project]   │
│                                                      │
│  ┌─ Showcase Projects (Public) ──────────────────┐ │
│  │                                                 │ │
│  │  • BuffaloAI                    [Edit]         │ │
│  │    Building • 24 views • 3 inquiries           │ │
│  │                                                 │ │
│  │  • LocalFood Marketplace        [Edit]         │ │
│  │    Launched • 156 views • 8 inquiries          │ │
│  │                                                 │ │
│  └─────────────────────────────────────────────────┘ │
│                                                      │
│  ┌─ Workspace Projects (Private Development) ────┐ │
│  │                                                 │ │
│  │  • EV Charging Network         [Open Editor]  │ │
│  │    BUF-2847 • Last edited 2 days ago          │ │
│  │    BMC: 60% complete • 12 journal entries     │ │
│  │    [Publish to Showcase]                       │ │
│  │                                                 │ │
│  │  • Healthcare App Idea         [Open Editor]  │ │
│  │    BUF-3921 • Last edited 1 week ago          │ │
│  │    BMC: 30% complete • 4 journal entries      │ │
│  │                                                 │ │
│  └─────────────────────────────────────────────────┘ │
│                                                      │
│  ┌─ Connection Requests ──────────────────────────┐ │
│  │                                                 │ │
│  │  • Sarah Johnson wants to collaborate on       │ │
│  │    BuffaloAI                   [View] [Reply]  │ │
│  │                                                 │ │
│  │  • Dr. Martinez (Mentor) interested in         │ │
│  │    LocalFood Marketplace       [View] [Reply]  │ │
│  │                                                 │ │
│  └─────────────────────────────────────────────────┘ │
│                                                      │
└─────────────────────────────────────────────────────┘
```

```
┌─────────────────────────────────────────────────────┐
│         WORKSPACE EDITOR (/project/[code])           │
├─────────────────────────────────────────────────────┤
│                                                      │
│  BuffaloAI (BUF-2847)              [Publish Toggle] │
│                                                      │
│  Tabs: Overview | Canvas | Journal | Settings      │
│                                                      │
│  [All existing workspace functionality remains]     │
│                                                      │
│  NEW in Settings:                                   │
│  ┌──────────────────────────────────────────────┐  │
│  │  Showcase Integration:                        │  │
│  │                                               │  │
│  │  □ Publish workspace to showcase              │  │
│  │  □ Link to existing showcase project          │  │
│  │  □ Sync updates automatically                 │  │
│  │                                               │  │
│  │  When published, showcase page will show:     │  │
│  │  • Latest description from BMC                │  │
│  │  • Current stage                              │  │
│  │  • Pivot count (adds credibility)             │  │
│  │  • "Developed with Buffalo Projects"          │  │
│  └──────────────────────────────────────────────┘  │
│                                                      │
└─────────────────────────────────────────────────────┘
```

---

### MENTOR ACCESS

```
┌─────────────────────────────────────────────────────┐
│              MENTOR DASHBOARD (/mentor)              │
├─────────────────────────────────────────────────────┤
│                                                      │
│  Projects Seeking Mentorship                        │
│                                                      │
│  Filters:                                           │
│  □ University Students Only                         │
│  □ Entrepreneurs Only                               │
│  □ My Expertise Areas (AI, SaaS, Marketing)        │
│  □ Stage: [All | Idea | Building | Testing]        │
│                                                      │
│  ┌────────────────────────────────────────────┐    │
│  │  BuffaloAI                       🎓 UB      │    │
│  │  By: John Smith • CS Senior • 2025         │    │
│  │                                             │    │
│  │  Seeking: Technical mentorship for AI/ML   │    │
│  │  Time commitment: 2 hours/month            │    │
│  │                                             │    │
│  │  [View Project]  [Offer to Mentor]         │    │
│  └────────────────────────────────────────────┘    │
│                                                      │
│  ┌────────────────────────────────────────────┐    │
│  │  EV Charging Platform           🔨 Indie   │    │
│  │  By: Sarah Martinez • First-time Founder   │    │
│  │                                             │    │
│  │  Seeking: Business model validation        │    │
│  │  Time commitment: 4 hours/month            │    │
│  │                                             │    │
│  │  [View Project]  [Offer to Mentor]         │    │
│  └────────────────────────────────────────────┘    │
│                                                      │
│  Your Active Mentorships:                           │
│  • Project A - Check-in due in 3 days              │
│  • Project B - Monthly sync tomorrow                │
│                                                      │
└─────────────────────────────────────────────────────┘
```

---

### EDUCATOR ACCESS

```
┌─────────────────────────────────────────────────────┐
│            EDUCATOR DASHBOARD (/educator)            │
├─────────────────────────────────────────────────────┤
│                                                      │
│  Your Cohorts                    [+ Create Cohort]  │
│                                                      │
│  ┌─ Fall 2024 Entrepreneurship (EEE 480) ────────┐ │
│  │                                                 │ │
│  │  32 students • 28 projects published           │ │
│  │                                                 │ │
│  │  Recent activity:                               │ │
│  │  • John Smith published "BuffaloAI"            │ │
│  │  • Sarah Johnson updated "LocalFood"           │ │
│  │  • Mike Chen added pivot to workspace          │ │
│  │                                                 │ │
│  │  [View All Student Projects]                   │ │
│  │  [Send Announcement]                            │ │
│  │  [Grade/Evaluate]                               │ │
│  │                                                 │ │
│  └─────────────────────────────────────────────────┘ │
│                                                      │
│  ┌─ Spring 2025 Capstone (CSE 400) ───────────────┐ │
│  │                                                 │ │
│  │  24 students • 0 projects (starts Jan 15)      │ │
│  │                                                 │ │
│  │  [Invite Students]                              │ │
│  │                                                 │ │
│  └─────────────────────────────────────────────────┘ │
│                                                      │
└─────────────────────────────────────────────────────┘
```

---

## 🎯 Connection Mechanisms (Not Social Features)

### 1. Direct Contact Request

**From project page → "Contact Owner"**

```
┌──────────────────────────────────────────┐
│  Contact John Smith about BuffaloAI      │
├──────────────────────────────────────────┤
│                                          │
│  Your name: [Auto-filled from profile]  │
│                                          │
│  Your email: [Auto-filled]               │
│                                          │
│  I'm interested in:                      │
│  ( ) Co-founding / Joining team          │
│  ( ) Collaborating on specific feature   │
│  ( ) Providing mentorship                │
│  ( ) Exploring partnership               │
│  ( ) Other                               │
│                                          │
│  Message:                                │
│  ┌────────────────────────────────────┐ │
│  │ Hi John,                            │ │
│  │                                     │ │
│  │ I saw your BuffaloAI project...    │ │
│  │                                     │ │
│  └────────────────────────────────────┘ │
│                                          │
│  □ Share my projects with John          │
│                                          │
│  [Send Message]                          │
│                                          │
│  Note: John will receive your email     │
│  and can reply directly.                │
│                                          │
└──────────────────────────────────────────┘
```

**What happens**:

- Email sent to project owner
- Includes your profile link
- Owner can reply via email
- OR owner can visit your profile → See your projects
- Connection happens outside platform initially

**Future**: Could add in-platform messaging

---

### 2. Mentor Offer

**From mentor dashboard → "Offer to Mentor"**

```
┌──────────────────────────────────────────┐
│  Offer Mentorship to John Smith          │
├──────────────────────────────────────────┤
│                                          │
│  Your expertise: [Auto-filled]           │
│  • AI/ML • 10 years experience           │
│  • Former CTO at [Company]               │
│                                          │
│  I can help with:                        │
│  □ Technical architecture                │
│  □ AI/ML implementation                  │
│  □ Product strategy                      │
│  □ Other: [____________]                 │
│                                          │
│  Time commitment:                        │
│  ( ) 1 hour/month                        │
│  ( ) 2 hours/month                       │
│  ( ) 4 hours/month                       │
│                                          │
│  Introduction message:                   │
│  ┌────────────────────────────────────┐ │
│  │ Hi John,                            │ │
│  │                                     │ │
│  │ I've mentored several AI projects  │ │
│  │ and would love to help...          │ │
│  │                                     │ │
│  └────────────────────────────────────┘ │
│                                          │
│  [Send Offer]                            │
│                                          │
└──────────────────────────────────────────┘
```

---

### 3. Collaboration Request

**From project page → "Interested in Collaborating"**

```
┌──────────────────────────────────────────┐
│  Collaboration Request                    │
├──────────────────────────────────────────┤
│                                          │
│  I want to collaborate on:               │
│  ( ) Co-founding / Joining as partner    │
│  ( ) Contributing code/design            │
│  ( ) Merging our projects                │
│  ( ) Building together                   │
│                                          │
│  What I bring:                           │
│  ┌────────────────────────────────────┐ │
│  │ • React expertise                   │ │
│  │ • Design skills                     │ │
│  │ • Buffalo healthcare connections   │ │
│  └────────────────────────────────────┘ │
│                                          │
│  My projects:                            │
│  • LocalHealth Platform (link)          │
│  • 2 other healthcare projects          │
│                                          │
│  Message:                                │
│  [Text area]                             │
│                                          │
│  [Send Request]                          │
│                                          │
└──────────────────────────────────────────┘
```

---

## 📊 User Profile Structure

### University Student Profile

```
┌──────────────────────────────────────────┐
│  John Smith                  🎓          │
│  University at Buffalo • 2025            │
│  Computer Science                         │
├──────────────────────────────────────────┤
│                                          │
│  About:                                  │
│  Senior studying AI/ML, passionate about │
│  using tech to solve Buffalo problems.   │
│                                          │
│  Buffalo Connection:                     │
│  • Born and raised in North Buffalo     │
│  • UB Blackstone LaunchPad member       │
│                                          │
│  Projects: (3)                           │
│  • BuffaloAI (Building)                  │
│  • Weather App (Launched)                │
│  • Course Project (Completed)            │
│                                          │
│  Skills:                                 │
│  Python • React • Machine Learning       │
│                                          │
│  Looking for:                            │
│  • Technical mentorship                  │
│  • Co-founder (business side)            │
│                                          │
│  [Contact John]                          │
│                                          │
└──────────────────────────────────────────┘
```

### Independent Builder Profile

```
┌──────────────────────────────────────────┐
│  Sarah Martinez              🔨          │
│  Buffalo Entrepreneur                    │
│  First-time Founder • 43North Alumni     │
├──────────────────────────────────────────┤
│                                          │
│  About:                                  │
│  Building EV charging infrastructure    │
│  for Buffalo. Former engineer at Tesla.  │
│                                          │
│  Buffalo Connection:                     │
│  • Moved to Buffalo 2022                │
│  • 43North 2023 cohort                  │
│  • Based in Larkinville                 │
│                                          │
│  Projects: (2)                           │
│  • EV Charging Network (Building)        │
│  • Previous: SolarTech (Exited 2020)    │
│                                          │
│  Experience:                             │
│  • 8 years in cleantech                 │
│  • Electrical engineering background     │
│                                          │
│  Looking for:                            │
│  • Strategic partnerships                │
│  • Buffalo-area investors                │
│                                          │
│  [Contact Sarah]                         │
│                                          │
└──────────────────────────────────────────┘
```

### Mentor Profile

```
┌──────────────────────────────────────────┐
│  Dr. Emily Chen                 🧭       │
│  Mentor • Professor • Former Founder     │
├──────────────────────────────────────────┤
│                                          │
│  Expertise:                              │
│  • SaaS business models                  │
│  • Enterprise sales                      │
│  • Fundraising (Series A-B)              │
│                                          │
│  Background:                             │
│  • Professor, UB School of Management   │
│  • Founded 2 SaaS companies (1 exit)    │
│  • 20+ years in tech industry           │
│                                          │
│  Mentoring:                              │
│  • 8 current mentees                     │
│  • Prefers: SaaS, B2B projects          │
│  • Availability: 4 hours/month          │
│                                          │
│  NOT accepting new mentees              │
│  (Check back January 2025)              │
│                                          │
└──────────────────────────────────────────┘
```

---

## 🎯 Key Differentiators from Social Platforms

### What Buffalo Projects DOES NOT Have:

❌ **News Feed**

- No infinite scroll of updates
- No "Sarah liked John's project"
- No posts/status updates

❌ **Follower/Following System**

- No follower counts
- No "Follow" buttons
- No social graph metrics

❌ **Likes/Hearts/Reactions**

- No gamification
- No vanity metrics
- Focus on meaningful connections

❌ **General Discussion Forums**

- Not a Reddit/Discord replacement
- Project-specific inquiries only
- Direct connections, not threads

❌ **User Profiles as Primary Content**

- Profiles support projects
- Projects are the primary content
- Not about building personal brand

---

### What Buffalo Projects DOES Have:

✅ **Project Showcase Pages**

- Rich project descriptions
- Live links and demos
- Team information
- Technology stack

✅ **Direct Connection Mechanisms**

- Contact project owner
- Request mentorship
- Propose collaboration
- Structured inquiry forms

✅ **University/Builder Distinction**

- Clear badges and context
- Different profiles for students vs. entrepreneurs
- Tailored connection opportunities

✅ **Workspace Tools (Optional)**

- Business Model Canvas
- Journal and documentation
- Private development
- Publish when ready

✅ **Mentor/Educator Features**

- Curated project feeds
- Structured mentorship
- Cohort management
- Progress tracking

---

## 🎓 University Integration Strategy

### Institution Partnerships

**Target Universities**:

1. University at Buffalo (UB)
2. Buffalo State University
3. Canisius University
4. D'Youville University
5. Medaille University

**Integration Points**:

#### 1. **Course Integration**

```
Entrepreneurship courses can:
• Require students to publish projects
• Track progress via Buffalo Projects
• Use platform for peer review
• Professor sees all student projects in cohort
```

#### 2. **Capstone Projects**

```
Engineering/CS capstones can:
• Showcase final projects
• Get feedback from Buffalo tech community
• Attract potential employers
• Build portfolio for job search
```

#### 3. **Academic Competitions**

```
Buffalo Projects as showcase platform for:
• Business plan competitions
• Hackathon projects
• Innovation challenges
• Pitch competitions
```

#### 4. **Student Organizations**

```
Student entrepreneurship clubs can:
• Create organization pages
• Showcase member projects
• Organize events
• Track club activities
```

---

## 📋 Complete Information Architecture (Final)

```
PUBLIC ACCESS (No Account)
│
├─ / (Homepage)
│  └─ Search, featured projects, stats
│
├─ /projects (Gallery)
│  ├─ All public projects
│  ├─ Filters: University/Indie, Stage, Tags
│  ├─ Search functionality
│  └─ Add project CTA
│
├─ /p/[slug] (Project Detail)
│  ├─ Full project information
│  ├─ Contact owner button
│  ├─ Owner profile preview
│  └─ Similar projects
│
├─ /resources (Buffalo Ecosystem)
│  └─ Curated resources directory
│
└─ /about
   └─ Mission, team, contact

─────────────────────────────────────────

LIGHT AUTH (Email Only)
│
├─ /add or /projects/new
│  ├─ Select: University vs. Indie
│  ├─ Import from GitHub
│  ├─ Manual entry form
│  └─ Publish immediately
│
└─ /p/[slug]/edit
   └─ Edit your showcase project

─────────────────────────────────────────

FULL AUTH (Workspace Account)
│
├─ /studio (Dashboard)
│  ├─ Your showcase projects
│  ├─ Your workspace projects
│  ├─ Connection requests
│  └─ Notifications
│
├─ /studio/new
│  ├─ Create workspace project
│  └─ Welcome modal (first-time)
│
├─ /project/[code] (Workspace Editor)
│  ├─ Overview tab
│  ├─ Canvas tab (BMC)
│  ├─ Journal tab
│  ├─ Documents tab
│  └─ Settings tab
│     └─ Showcase integration
│
├─ /profile (Your Profile)
│  ├─ Public profile info
│  ├─ Your projects list
│  └─ Edit profile
│
└─ /profile/[userId] (Other User)
   ├─ View public profile
   ├─ See their projects
   └─ Contact button

─────────────────────────────────────────

MENTOR ACCESS
│
├─ /mentor (Mentor Dashboard)
│  ├─ Projects seeking mentorship
│  ├─ Filter by student/entrepreneur
│  ├─ Filter by expertise area
│  └─ Your active mentorships
│
└─ /mentor/requests
   └─ Incoming mentorship requests

─────────────────────────────────────────

EDUCATOR ACCESS
│
├─ /educator (Educator Dashboard)
│  ├─ Your cohorts
│  ├─ Student projects
│  └─ Announcements
│
├─ /educator/cohort/[id]
│  ├─ Cohort details
│  ├─ Student list
│  ├─ All projects
│  └─ Grade/evaluate
│
└─ /educator/cohort/new
   └─ Create new cohort
```

---

## 🎯 Core Value Props by User Type

### University Students

**Primary**: "Portfolio for your coursework and side projects"
**Secondary**: "Find collaborators and get mentorship"
**Tertiary**: "Transition projects to startups post-graduation"

### Independent Builders

**Primary**: "Showcase your startup to Buffalo's ecosystem"
**Secondary**: "Connect with mentors, investors, co-founders"
**Tertiary**: "Use workspace tools to iterate"

### Mentors

**Primary**: "Discover promising Buffalo projects to advise"
**Secondary**: "Give back to Buffalo's builder community"
**Tertiary**: "Stay connected to innovation ecosystem"

### Educators

**Primary**: "Manage student projects and track progress"
**Secondary**: "Connect students with real-world mentors"
**Tertiary**: "Showcase program outcomes"

---

## ✅ Implementation Priority

### Phase 1 (Jan 1st): Showcase Foundation

1. Public gallery
2. Project detail pages
3. Add project (university vs. indie selection)
4. Basic profiles
5. Contact mechanisms

### Phase 2 (Late Jan): Connection Layer

1. Contact owner functionality
2. Mentor offer system
3. Collaboration requests
4. Email notifications

### Phase 3 (Feb-March): Workspace Tools

1. Full authentication
2. Workspace editor
3. BMC and journal
4. Showcase integration

### Phase 4 (Apr-June): Ecosystem

1. Mentor dashboard
2. Educator cohorts
3. Advanced search
4. Analytics

---

_Platform Identity: Project showcase, not social network_
_Core Value: Give builders a place to post projects_
_Key Distinction: University vs. Non-university_
_Connection Model: Direct, purposeful, facilitated_

🦬 **Buffalo Projects: Where Buffalo builders showcase their work and connect with the right people.**
