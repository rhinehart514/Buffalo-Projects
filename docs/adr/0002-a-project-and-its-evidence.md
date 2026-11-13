# A Project and its evidence are tied by the repository it names

Two things were both called a project: the Work context's Project, which a person writes and can keep private, and the Grid's Imported project, which is read from GitHub or an address and replaced on every read. Merging them into one record would let a nightly read overwrite what a person wrote, or make a person write a record before anything of theirs could be shown. We decided they stay two records with one tie: a Project may name its repository, and a Profile shows the two as one row. A Project that names none is matched by its name, as before, and an Imported project with no Project is shown on its own.

Accepted November 13, 2026. Considered and rejected: one merged record; a join table owned by the Profile (it would be the Profile's first storage, against ADR 0001).
