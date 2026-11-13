# Connections

Outside systems a person lets read on their behalf, so true numbers about their Projects arrive without anyone typing them. A Connection only reads; it never writes to the outside system.

## Language

**Connection**:
One outside system (Vercel, Stripe) a person has let Buffalo Projects read with a read-only key, and the Projects it reports on. It posts Results to those Projects; it changes nothing else.
_Avoid_: Integration, source (a Source is what feeds a person's record), sync

**Connection column**:
A Result column whose Results a Connection posted. Who can see it is set per column: the Team only, or also the People the owner sends a Project to. It is never on a Public page.
_Avoid_: Integration column, synced column

## Relationships

- A Connection posts Results through the Grid; the Grid owns Results.
- A Connection column's Results can move a Project's Stage (to Used or Paid). Who can see the column decides who can see that proof.
