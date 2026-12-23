# Entity relationships

```mermaid
erDiagram
  User ||--o| Staff : authenticates
  Staff ||--o{ AvailabilityWindow : has
  Staff ||--o{ DraftAssignment : assigned
  Staff ||--o{ PublishedDuty : historical_identity
  Room ||--o{ RoomRequirement : hosts
  ExamSession ||--|{ RoomRequirement : needs
  RoomRequirement ||--o{ DraftAssignment : defines_slots
  DraftRoster ||--o{ DraftAssignment : editable
  User ||--o{ PublishedVersion : publishes
  PublishedVersion ||--o{ PublishedDuty : immutable_snapshot
  PublishedVersion ||--|{ AuditEntry : records
  User ||--o{ AuditEntry : responsible_actor
```

`SystemState(current)` serializes coordinator writes and tracks changes to input data. `DraftRoster(current)` has a monotonic revision for optimistic concurrency. A draft's source data revision detects stale input. `PublishedVersion.sourceDraftRevision` is unique, so one draft revision cannot be published twice.

`PublishedDuty` copies staff name/code, room name, course and times. It deliberately stores a requirement identifier without a foreign key, so editing/removing current requirements cannot rewrite history. Each snapshot is unique by version, requirement and slot. Parent version IDs and audit details let the coordinator follow revisions.

Timestamps use `timestamptz(3)`. Nonnegative caps, positive invigilator counts, positive slots and start-before-end constraints exist in SQL. Room overlap and eligibility are checked in backend services under a transaction lock. Availability windows may overlap; the pure engine merges their coverage.

`SocketIoAttachment` maps to `socket_io_attachments` and has no business-data relationships. It temporarily stores large/binary packets for cross-instance socket transport. The adapter removes expired attachments; published snapshots and audit history are unaffected.
