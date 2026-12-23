# Test plan

| Requirement | Verification |
| --- | --- |
| FR-01, NFR-01 | HTTP boundary tests; integration login, hash persistence and coordinator/staff permissions |
| FR-02–03 | Staff/availability API workflow; caps, full-window coverage, missing availability and inactive staff rule tests |
| FR-04–05 | Session/room workflow, duplicate rooms and positive duration validation, room overlap rejection |
| FR-06–08 | Complete allocation, deterministic fairness, shortages and explicit vacancy reasons |
| FR-09 | Ineligible replacement rejection, same-person/cap boundary, excluded current slot |
| FR-10 | Exact count/hour assertions, frontend roster grouping/filter tests |
| FR-11 | Draft changes, publish confirmations, CSV/PDF content and scoped export workflow |
| FR-12 | Immutable tables, old names preserved after source edits, actor/reason audit records |
| Real-time | Publication change list contains removed and added staff; authenticated socket integration |
| Consistency | Transaction rollback, schema-aware state lock, stale inputs and competing writes |
| NFR-05 | Under 5000 ms for 50 staff, 100 sessions and 150 room requirements |
| Frontend | Login errors, form serialization, timezone conversion and roster filtering/summary tests |
| Reproducibility | Root install/setup/build, PostgreSQL migrations, CI and Docker instructions |

Boundary classes: zero vs negative caps, fractional duty counts, unavailable-by-default, adjacent/partial overlaps, segmented availability with and without a gap, no staff, malformed dates, missing timezone, duplicate room requirements, unauthorized requests and unpublished history isolation.

Manual demonstration: create staff and availability; create rooms and existing exams; generate and review draft; attempt a conflicting replacement; publish; log in as staff; revise an assignment as coordinator; verify live update and immutable prior version; print/download duty sheets.

Test evidence is recorded in `docs/VERIFICATION.md`, with environmental limitations in `docs/KNOWN-LIMITATIONS.md`. Optional extensions in the proposal are outside this test plan.
