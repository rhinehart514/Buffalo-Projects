# Build-program privacy

The build program adds scoped records around existing Projects and WorkEntries. It does not copy the entire underlying work history or silently publish a participant profile.

Public outputs, asks and exhibits require a separate approval. Public reads recheck source publication and source fingerprints. Exhibits additionally recheck each selected public, owner-approved WorkEntry. A source becoming private, unavailable or changed suppresses the dependent public projection until it is reviewed again. No CDN is authorized to cache private records.

An ask response is private to its sender and the source Project owner. The sender supplies the name and message they approve sharing. Internal sender/recipient account identifiers are not part of response DTOs. Withdrawing a response clears its stored message, supplied name and reply, while retaining a revision tombstone to block stale retries. Previously viewed, printed or exported copies cannot be recalled.

The account-deletion ownership inventory includes the new root collections. Account deletion removes an exchange when either its sender or recipient deletes their account. Account-deleting status blocks new writes and public projections immediately; the existing deletion flow performs the actual cleanup. Enrollment state under the Builder root is removed recursively with that root.

The authenticated build export is sectioned and cursor-paginated. It returns only owned records or the private responses received by the requester, never another person's broader Project, cohort roster or account identity. A page is not represented as a complete export while a continuation remains. Existing Project and WorkEntry export remains the source for original work.

These are application contracts, not a claim that a third-party archive or previously delivered email can be erased. Publication and response permissions do not authorize Slack ingestion, external outreach, a venue reservation or equipment use.
