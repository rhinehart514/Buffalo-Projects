# Product-wide redesign research

September 6, 2026. Working recommendation for Jacob's expanded research brief. Covers page composition, navigation and flows, including rebuilding pages. This is not a shipped redesign or a completed visual audit. The earlier shared-UI-only scope is superseded by this product-wide investigation.

## Experience to pursue

Someone should recognize a real possibility in Buffalo, understand whether it fits, and take a useful next step. Someone bringing their own work should feel that it belongs here and is worth sharing. Competitive ambition must show through usefulness, specificity and execution; a visual treatment cannot establish adoption or competitive advantage.

Recommend a spatial discovery experience connected to expressive detail pages and a focused personal work area. Keep the Map central. Give places, events and people's chosen work enough room to be recognizable. Put participation facts and actions where someone makes the decision. Retain Buffalo's authored typography, materials and mark while allowing different page proportions.

Three composition hypotheses were considered: a city atlas emphasizes geography and contextual discovery; an editorial browse experience emphasizes photography and curated sequences; a task-first experience begins with a person's stated intention. Recommend the atlas with editorial detail pages for the existing release. Task-first entry deserves a separate working prototype: the inspected inventory does not establish a complete intention-to-local-help journey. These are research hypotheses, not three rendered alternatives or an adopted navigation change.

## Decisions across the product

The route-complete owner remains [release-audit-order.md](release-audit-order.md). This table assigns a design direction to every family in that queue, including non-page surfaces.

| Section | Recommended composition and flow | What to keep, collapse or rebuild | Proof needed |
| --- | --- | --- | --- |
| Map, Jobs and Events | Results and geography act as one selection surface. Clear search, meaningful result facts, selected preview, return to the same position. On phones prioritize results and a deliberate map/detail transition. | Keep geographic truth and accountless saving. Reshape controls and mobile composition where needed. Collapse competing filter/navigation regions. | Find a relevant record without guidance; list works without WebGL; back restores selection. |
| Job and Event details; job collections | Title and useful terms first; recognizable employer/host; one source action; related local context below. Events lead with date and place; Jobs lead with role and terms. | Rebuild layout if shared generic detail framing obscures the decision. Share spacing and fact treatments, not identical content order. Collections remain useful deep links into discovery. | Person can explain fit and destination before clicking. Unavailable or stale records remain understandable. |
| Space discovery and detail | Show the actual place, what someone can do there, access conditions, operator and next step. Put related events close to that invitation. | Rebuild descriptive pages around participation. Use images only when supplied and appropriate. Keep 469's actual planning/operating status and its own site's authority explicit. | Visitor understands whether they can go, what to bring and who controls access. No fabricated availability. |
| Organizations | Identity, purpose and useful current connections in one page: openings, events and Spaces as available. Directory rows help choose, not admire logos. | Collapse repeated descriptions and detached connected-content sections. Keep claim/correction controls subordinate and distinct. | Visitor finds a useful connection; organization can distinguish its own approved information from source observations. |
| Your work; Project creation and editing | Begin with the person's work and the clearest continuation. Short creation entry; project content dominates; contextual editing and saving. | Rebuild the composition if it resembles an administrative dashboard. Collapse duplicate project headers and persistent toolbars. Preserve working data contracts. | Create, edit, reload and continue a private Project without losing work. No implied matching capability. |
| Personal profile and shared Projects | Authored identity and chosen work, with generous presentation of real content. Owner editor and preview use the same public rendering where possible. | Rebuild portfolio presentation if needed. Keep privacy/sharing decisions close to preview. No People directory. | A sparse profile still looks intentional. Owner can share, inspect anonymously and revoke successfully. |
| Join, sign-in, recovery | Focused entry tied to the action already chosen; minimum required information; preserve destination and draft. | Collapse duplicate setup questions and avoid a separate onboarding tour. Keep legitimate account/profile distinctions behind clear language. | Anonymous-to-account continuation survives reload, failure and an existing account. |
| Account settings and connections | Stable section navigation, compact content groups, clear local save feedback. Separate identity editing from security and connected services. | Collapse duplicate profile fields across destinations. Reuse controls; reshape section hierarchy. | Change persists; unsaved/error states are visible; revocation and deletion remain explicit. |
| Organization, Space and Cohort management | Resource identity and access state first; editing sections; private save, faithful preview and deliberate publication. | Rebuild long forms around meaningful sections. Share editing conventions, preserve resource-specific permissions and fields. Avoid duplicate preview implementations. | Operator can explain what is private versus public and verify a saved or published result. |
| Cohort summaries and working-room interest | Purpose, actual status, audience and the next honest action. A compact form followed by an exact receipt. | Collapse repeated pitch and explanatory regions. Retain private roster and meeting-link boundaries. | Interest is not confused with membership, admission or a confirmed event. |
| Invitations, claims, corrections, vouches and CLI authorization | One contextual task with the resource and consequence visible; short form; unambiguous completion or recovery. | Share focused layout and feedback. Keep distinct authority semantics; do not merge unlike operations into one generic approval modal. | Expired, revoked, unauthorized and duplicate paths are complete. |
| About, guides, reports, methodology, legal and developers | Authored reading pages with strong title/prose rhythm; relevant tables, examples or code; one useful continuation. | Share reading geometry; rebuild individual content order when it hides the answer. Remove repeated promotional sections. | Real long content works on narrow screens and links lead somewhere useful. |
| Admin | Dense, legible record work with clear authority and consequences. | Retain operational density; consolidate repeated record controls and confirmation behavior. | Correct actor can complete the task; unauthorized actor cannot. |
| Embeds, emails, social previews and install surfaces | Recognizable small expressions of the same object; clear origin and continuation. | Reuse public-safe rendering/data where appropriate. Design specifically for host widths and email constraints. | No private data in preview; unavailable state works; consent and link targets are correct. |
| Navigation, feedback and global recovery | Clear public exploration and personal destinations; contextual return paths; consistent focus, loading and feedback. | Derive shared primitives from the page compositions. Collapse redundant controls and universal-shell assumptions. Keep studies outside product navigation. | Keyboard, mobile, reduced motion, loading/error recovery and browser history work across families. |

## Mobbin evidence inspected

These are captured references, not evidence of current live behavior or conversion performance. Images were inspected through MCP. Only three evenly spaced previews of the five-screen flow were supplied inline; intermediate screens and animation were not audited.

| Reference | Visible evidence | Buffalo application and limit |
| --- | --- | --- |
| [Airbnb search](https://mobbin.com/screens/4b9d614f-7f68-47bb-83e6-7fd35efca097) | Results beside a map, search above both, strong place imagery. | Preserve selection and geographic context. Do not copy accommodation pricing pins or require imagery for every local record. |
| [Airbnb location detail](https://mobbin.com/screens/e63057a5-994f-4ef4-96a8-fcc22f1264eb) | Location explanation beside a large map and a selected place preview. | Pair place context with a meaningful selected object. Avoid nested map experiences without a real need. |
| [Luma event](https://mobbin.com/screens/fb172cac-fa93-407d-bb68-1dc4a27db64d) | Cover and host beside title, time, location, invitation action and description. | Make participation and host identity legible early. Buffalo's source-owned events still hand off to the organizer. |
| [Luma registration flow](https://mobbin.com/flows/fea2a437-a576-4214-a44f-f1d34f54857d) | Previewed event list, focused information form, then a confirmed state in a detail panel with calendar continuation. | Design an explicit receipt for Buffalo-owned forms. Never show registration success after merely opening an external site. |
| [Notion creator profile](https://mobbin.com/screens/4e727978-b106-4c51-b9a9-c2ed1853047f) | Cover, avatar, authored introduction and work/services beneath; contextual action on the right. | Give personal work identity and authorship. This is a creator/services profile, not proof that Buffalo should add booking, budgets or service categories. |
| [Linear project](https://mobbin.com/screens/649fcb71-a33d-420b-aa0f-aecb25070e13) | Project title, description and resources dominate the document; properties remain secondary. | Let the Project be the main object. Do not import issue tracking, milestones or an enterprise sidebar without a user need. |
| [Webflow account menu](https://mobbin.com/screens/e6ef30e7-d8d2-450f-b039-1fd1ccc0bdd3) | Identity and personal/workspace destinations grouped in an account menu. | Clarify personal versus operator destinations. Public navigation currently needs an auth-initialization review before adding identity or sign-out. |
| [ChatGPT settings](https://mobbin.com/screens/8caac175-8430-4dd8-b924-591b7efb5e47) | Section navigation separated from the active account content in a modal. | Apply clear section/content hierarchy. A modal is not automatically the right home for Buffalo's full settings editor. |

## 21st component decisions

Catalog search succeeded. Two candidates had both preview and source inspected. No component was installed. Search availability is not a quality, license or accessibility certification.

| Candidate | Decision | Reason and next use |
| --- | --- | --- |
| [File Upload, anubra266](https://21st.dev/@anubra266/components/file-upload-1), ID 6334 | Adapt the compact preview/change/remove pattern into the existing uploader. | Source adds Ark UI and Lucide, while Buffalo already uses Base UI and Phosphor. Demo lacks Buffalo's upload persistence, size/error and permission contracts. Reuse existing infrastructure and prove pending, failed, removed and saved states. |
| [Image Gallery, prebuiltui](https://21st.dev/@prebuiltui/components/image-gallery), ID 7220 | Reject direct installation. | Source imports Poppins with a universal font selector, uses hover-width expansion, fixed-height images and generic alt text. Preview's narrow image strips hide the actual place. Seek an accessible selected-image gallery only if the content inventory warrants one. |
| [Settings Sidebar Accordion, cnippet.dev](https://21st.dev/@cnippet.dev/components/settings-sidebar-accordion), ID 24875 | Candidate only; source and rendered behavior not reviewed. | Could inform long management editors. A small settings area should use plain section links instead of adding nested navigation. |
| [Sidebar, shadcn](https://21st.dev/@shadcn/components/sidebar), ID 1627 | Reference candidate; do not replace the product shell by default. | A generic persistent sidebar is not the recommendation for public discovery. Assess only against operator navigation needs. |
| [Search Tool, serafimcloud](https://21st.dev/@serafimcloud/components/search-tool), ID 12365 | Reject for Map results. | Catalog describes a collapsible agent-tool result card. It exposes machinery and solves a different interaction. |

Use the existing Button, Field, Input, Select, Textarea, Dialog, Popover, EmptyState, Skeleton, public-safe views and tokens unless a demonstrated gap justifies replacement. Select 21st components against an approved page composition, not as the source of the product's identity. Source retrieval and adaptation should include license review before copying code.

## Context7 implementation grounding

The inspected manifest declares Base UI 1.6.0, Motion 13.2.0, MapLibre ^5.24.0, Next ^15.5.7 and React ^19.2.0. These are declared versions, not a new runtime compatibility test.

Context7 resolved Base UI and returned version 1.6.0 documentation. [Dialog.Viewport](https://github.com/mui/base-ui/blob/v1.6.0/docs/src/app/(docs)/react/components/dialog/types.md) supports a scrollable positioning container. Use this as the starting point for narrow/short viewport detail overlays; retain meaningful titles, descriptions and focus restoration. The [1.6.0 setup guidance](https://github.com/mui/base-ui/blob/v1.6.0/docs/src/app/(docs)/react/overview/quick-start/page.mdx) also describes an iOS 26+ backdrop/body positioning requirement. Validate that behavior in Safari before adopting a global CSS change.

Context7 supplies implementation facts, not taste or evidence that an interaction works in this product. Query the exact installed library for specific routing, motion and map decisions when those designs are concrete. Do not replace the working map engine or add a UI framework because a reference uses one.

## Next research and design outputs

1. Capture the current rendered families at desktop and phone widths, including sparse content, and attach them to the route audit. Existing screenshots establish only their recorded coverage.
2. Produce comparable full-page compositions for discovery, a Space/Event decision, and a personal Project/profile. These establish relationships used across the remaining families; the coverage table above remains the full scope.
3. Choose exact component candidates per composition after preview/source inspection. Record keep/adapt/rebuild decisions and dependency cost. Expand Mobbin research where evidence remains weak: operator publication, sparse personal work, invitation recovery and mobile detail continuity.
4. Carry the chosen layout language through every family, then derive shared components from repeated needs. Preserve URLs or provide deliberate compatibility paths when flows collapse.
5. Verify complete journeys using the existing audit queue. Ask people to find something relevant, judge participation and bring/share work without coaching. Record confusion, successful outcomes and reasons to return; do not treat a beautiful screenshot as proof of the desired feeling.

The immediate design question is whether a visitor can say “I can do something here” and identify the action. The competitive claim remains a hypothesis until real use demonstrates it.
