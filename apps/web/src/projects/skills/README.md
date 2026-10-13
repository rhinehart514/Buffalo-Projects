# Shown skills

The Builder confirms a suggestion extracted from an exact line in their own WorkEntry. A completed, visible witness Vouch can support that skill; this is evidence of work, not a license or certification. Organization acceptance belongs to the separate credits implementation.

`model.ts` owns commands and the audience contract: `[]` means Only me, `community` means people in the Builder's projects or room, and `profile` means anyone admitted to their profile. Commands select at most one audience. Reading old decisions maps project-people/cohort to community and preserves profile consent. Retired asker/application shares become Only me. Legacy combinations remain readable until the Builder selects a current choice.

`service.ts` reads current entries, projects, decisions and vouches. Decisions are stored under `builders/{uid}/skillDecisions`; the derived `skillLedger` stores only an index. It is never evidence or an authorization source. Repository fingerprint comparison skips writes when the ledger content hasn't changed. Entry writes schedule a fault-isolated refresh after the response.

`resolve.ts` filters each supporting line and witness for the actual reader. Non-owner readers need both the selected audience and a public WorkEntry on a visible Project. Membership does not expose private entries. `readers.ts` verifies active Cohort V2 participants or confirmed active weekly-room membership (pending interest and unsubscribed records grant no access). Project membership is resolved from current owner/co-owner/collaborator IDs. Profile privacy and link tokens are checked before skills are read.

`publicBuilderReads.ts` composes the filtered view for public HTML, JSON and owner preview. Signed-in HTML viewers obtain their additional community view through an authenticated, uncached JSON read. Only JSON requests authenticated on the server pass a reader UID. Preview shows the profile-shared projection, even when the owner has kept the profile private. Skills failures leave the rest of the record available.

`GET /api/builder/opportunities?includeSkills=1` returns the caller's own skill view alongside matches from the same computation. Skills outages preserve word-based matches. Matching never applies to an employer or creates application sharing.

Firebase client rules deny these records. Commands require a Builder session and recheck account status in their decision transaction. No new client write path or second evidence database is introduced.
