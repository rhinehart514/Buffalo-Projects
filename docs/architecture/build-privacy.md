# Build-program privacy

The build program adds scoped records around existing Projects and WorkEntries. It does not copy the entire underlying work history or silently publish a participant profile.

Public outputs, asks and exhibits require a separate approval. Public reads recheck source publication and source fingerprints. Exhibits additionally recheck each selected public, owner-approved WorkEntry. A source becoming private, unavailable or changed suppresses the dependent public projection until it is reviewed again. No CDN is authorized to cache private records.

An ask response is private to its sender and to every owner and co-owner of the source Project, who all read the same record in `projectExchanges`. A collaborator is not an owner and sees none. The sender supplies the name and message they approve sharing. Internal account identifiers are not part of response DTOs. Withdrawing a response clears its stored message and supplied name, keeping only that it happened, and lets the sender send a new one. Previously viewed, printed or exported copies cannot be recalled.

The account-deletion ownership inventory includes the new root collections. Account deletion removes a response when its sender or the Project's storage owner deletes their account. Account-deleting status blocks new writes and public projections immediately; the existing deletion flow performs the actual cleanup. Enrollment state under the Builder root is removed recursively with that root.

The authenticated build export is sectioned and cursor-paginated. It returns only owned records or the private responses the requester sent or received as the Project's storage owner, never another person's broader Project, cohort roster or account identity. A page is not represented as a complete export while a continuation remains. Existing Project and WorkEntry export remains the source for original work.

These are application contracts, not a claim that a third-party archive or previously delivered email can be erased. Publication and response permissions do not authorize Slack ingestion, external outreach, a venue reservation or equipment use.
