# Keep Design Direction renderers independent

The Design Library will drive Civic Ledger, Workshop Canvas, and Cobalt Ribbon
from shared journey state and Base UI-backed controls, but each direction will
own an independent renderer rather than a `direction` variant inside one large
component. This deliberately accepts some prototype duplication so the three
hypotheses can diverge in composition and behavior without being averaged by a
shared layout abstraction; shared Product Components are promoted only after a
direction survives judgment.
