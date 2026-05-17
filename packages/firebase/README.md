# @buffalo/firebase

Firebase adapter boundary for Buffalo core ports.

The package is intentionally a stub right now. Its job is to reserve the adapter
surface while existing production Firebase services still live in
`apps/web/src/services`.

## Next Extraction

Move one narrow project repository method from `apps/web/src/services` into this
adapter once the package boundary is ready to be proven against real app usage.
