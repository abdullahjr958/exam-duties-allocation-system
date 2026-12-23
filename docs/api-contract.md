# API contract v1

Base `/api`. JSON successes `{ data: T }`; errors `{ error: { code, message, fields? } }`. Cookie authentication with `credentials: 'include'`. Every POST/PUT/PATCH/DELETE must include `X-Requested-With: ExamDuties`; an Origin header, when present, must match APP_ORIGIN. No JWT in localStorage. Date strings are ISO instants with timezone; UI converts Pakistan local inputs to `+05:00` instants. All list endpoints return arrays (no pagination for one department).

## Types

```ts
type User = {id:string; username:string; role:'COORDINATOR'|'STAFF'; staffId:string|null};
type Staff = {id:string;staffCode:string;name:string;email:string;active:boolean;maxDuties:number;maxHours:number|null;availability:{id:string;startsAt:string;endsAt:string}[];user?:{username:string}|null};
type Room = {id:string;name:string;description:string};
type Session = {id:string;courseCode:string;courseName:string;startsAt:string;endsAt:string;requirements:{id:string;roomId:string;requiredCount:number;room:Room}[]};
type Duty = {id:string;requirementId:string;slot:number;staffId:string|null;staffName:string|null;staffCode:string|null;courseCode:string;courseName:string;roomName:string;startsAt:string;endsAt:string;vacancyReasons:string[]};
type Workload = {staffId:string;staffName:string;staffCode:string;dutyCount:number;totalHours:number};
type Draft = {id:string;revision:number;sourceVersionId:string|null;published:boolean;stale:boolean;assignments:Duty[];workloads:Workload[]};
type Version = {id:string;version:number;publishedAt:string;publishedBy:string;reason:string;vacancyCount:number;dutyCount:number};
type Published = Version & {assignments:Duty[];workloads:Workload[]};
```

## Authentication

- POST `/auth/login` `{username,password}` -> User, sets HttpOnly session cookie (8 hours).
- GET `/auth/me` -> User; 401 if no valid session.
- POST `/auth/logout` `{}` -> `{loggedOut:true}`.

## Coordinator data management

- GET `/staff` -> Staff[].
- POST `/staff` `{staffCode,name,email,maxDuties,maxHours?:number|null,username,password}` -> Staff. Provisions staff login atomically.
- PUT `/staff/:id` `{staffCode,name,email,maxDuties,maxHours?:number|null,active}` -> Staff. Username/password unchanged.
- PUT `/staff/:id/availability` `{windows:[{startsAt,endsAt}]}` -> Staff. Replaces availability windows. Empty means unavailable.
- GET `/rooms` -> Room[].
- POST `/rooms` `{name,description?:string}` -> Room.
- PUT `/rooms/:id` `{name,description?:string}` -> Room.
- GET `/sessions` -> Session[].
- POST `/sessions` `{courseCode,courseName,startsAt,endsAt,requirements:[{roomId,requiredCount}]}` -> Session.
- PUT `/sessions/:id` same body -> Session. Reject overlapping bookings of a room. Requirement identifiers for retained rooms remain stable. When a session has been used in a draft, remove or change requirements by creating a new draft after the edit; server marks old draft stale.

Passwords: 10 to 128 characters, with a maximum of 72 UTF-8 bytes to prevent bcrypt truncation. Duty caps: integer 0–1000. Optional hours cap: 0–10000. Required invigilators: integer 1–100. At most 1000 availability windows or room requirements per request; bounded list sizes and reasonable string lengths. Start must precede end. Strings trimmed except passwords. Export `staffId=vacant` selects vacancies after role scope has been applied.

## Coordinator drafts

- GET `/rosters/draft` -> Draft|null.
- POST `/rosters/generate` `{expectedRevision:number|null,confirmReplace:boolean}` -> Draft. `null` means no draft expected. Replaces current draft and starts from current input data, with no inherited assignments.
- PUT `/rosters/assignments/:id` `{staffId:string|null,expectedRevision:number}` -> Draft. Null explicitly vacates a slot. Check replacement against other duties in draft.
- POST `/rosters/revise` `{versionId,expectedRevision:number|null,confirmReplace:boolean}` -> Draft. Copy latest publication for editing; only latest version permitted.
- POST `/rosters/publish` `{expectedRevision:number,confirmVacancies:boolean,reason?:string}` -> Published. Revision requires nonempty reason, max 500 characters. Creates a new complete snapshot and audit entry; rejects a draft already published without changes.

Errors: 409 `STALE_DRAFT` means refetch; 409 `STALE_INPUTS` means regenerate/revise; 422 `INELIGIBLE` includes eligibility reasons; 409 `CONFIRM_REPLACE` or `CONFIRM_VACANCIES` require user confirmation; validation errors 400. Publishing never permits ineligible assigned duties. Input edits stale the draft.

## Published rosters (both roles)

- GET `/rosters/latest` -> Published|null.
- GET `/rosters/versions` -> Version[]. Staff get their own counts only.
- GET `/rosters/versions/:id` -> Published. Staff get only their own assigned duties; coordinator gets vacancies and all duties.
- GET `/rosters/versions/:id/export?format=csv|pdf` -> attachment. Optional `staffId`, `date` (YYYY-MM-DD in Asia/Karachi), and `roomName` filters apply after server-enforced staff scope. Browser may use a normal same-origin anchor.
- GET `/audit` -> audit entries (coordinator only).

Audit details contain `changes` over the union of old and new requirement/slot keys. Each has `type` (`ADDED`, `REMOVED`, `UPDATED`), `before`/`after` snapshots (nullable), requirement/slot and previous/current staff IDs. Snapshots include course, room, staff display fields, times and vacancy reasons; unchanged staff does not hide a schedule change. A draft with `published:true` is read-only until regenerated or revised.

Published summary counts and workloads are scoped to returned duties for staff, and to full roster for coordinator. Existing published data remain unchanged by later edits to master records.

## Socket.IO

Same origin; cookies included; the client uses WebSocket transport directly. Socket authentication verifies current active user and JWT. Only STAFF users join server-derived room `staff:<staffId>`. Event `roster:published` payload `{versionId:string,version:number}`; the client acknowledges receipt with the Socket.IO acknowledgement callback. Notify staff whose duties changed, including removed staff. Frontend invalidates roster queries and shows a dismissible message. A reconnect refetches published data. No offline delivery guarantee. Multiple instances use the PostgreSQL adapter with a direct `SOCKET_DATABASE_URL` to the same database/branch/schema. Notifications wait up to five seconds for acknowledgements; notification failures do not roll back a committed publication.

## Frontend navigation

`/login`; coordinator `/`, `/staff`, `/rooms`, `/exams`, `/draft`, `/published`; staff `/my-duties`. Responsive sidebar/header, accessible form labels, visible request errors and success states. Roster view switches grouping/filter between staff, date and room and displays totals. Confirm replacement of an existing draft, confirmation of vacancies on publish, revision reason. UI hides coordinator routes from staff; API also enforces permissions.
