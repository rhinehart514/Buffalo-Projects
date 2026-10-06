# Agent delegation

Starting work on an agent a person already pays for, on their account, from a Project's next move. The one place where Buffalo Projects acts outward on someone's behalf, and only through a connection they made.

## Language

**Agent connection**:
One person's revocable permission for Buffalo Projects to start one agent (a Claude Code routine, a Cursor cloud agent) on that person's account, at their cost, limited to named repositories. Outbound. Not a Connector, which receives information.
_Avoid_: Integration, connector, API key (for the permission itself)

**Agent task**:
One next move sent to one agent through one agent connection, with a status and a returned result.
_Avoid_: Job (taken by the jobs index), dispatch, assignment

**Returned result**:
The draft pull request an agent task produces. It is an Artifact, recorded as a private Review draft authored by the connection's owner.
_Avoid_: Shipment, outcome

## Rules

- Only a connection's owner can start, record, accept or reject work on it. Anyone with access to the Project can propose a task on it; the task waits for that owner.
- Credentials are encrypted per person and never returned by any read.
- The agent is told to open a draft pull request and never to merge, deploy, send, publish, spend or touch production data.
- Buffalo Projects never runs an agent of its own and never pays for agent compute.
- An accepted task closes its next move. It does not change a goal's number and does not count as a weekly shipment by itself.
