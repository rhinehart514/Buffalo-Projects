# 0012: Include personal profiles and sharing

Status: Accepted from the owner’s September 6, 2026 request and clarification.

## Decision

Include personal profiles and sharing in this release. Do not include a People directory. Public discovery remains accountless; a profile is optional and belongs to its person.

Expose `/app/profile` as the dedicated owner destination. Reuse the existing Builder identity, Profile editor, authenticated APIs, private preview, and `/b/[handle]` sharing routes. Account-only organization managers can explicitly create a personal profile without changing their grants. Creating a profile starts private and does not require creating a Project.

Preserve private, tokenized link, and public visibility, owner-controlled link replacement, and separate Project/work visibility. Do not create a parallel identity schema or infer publication, affiliation, availability, or permission to contact someone.

This supersedes the compatibility-only treatment of personal Profiles in ADRs 0002 and 0011. It does not promote inherited Vouch, ranking, outreach, or other workflows. Local implementation and tests do not prove deployment or adoption.
