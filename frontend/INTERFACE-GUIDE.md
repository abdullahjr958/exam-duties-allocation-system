# Interface guide

The workspace uses a restrained navy navigation panel, light blue accents, white cards and readable status labels. The sidebar becomes a menu on narrow screens. Forms open in keyboard-accessible dialogs; errors appear by the field or in a visible request-error panel.

## Coordinator flow

1. **Overview** shows active staff, exams, venues, the latest publication, and links to the three setup essentials.
2. **Staff** → **Add staff** creates the staff profile and login together. Set maximum duties and, optionally, maximum hours. The initial password is 10–128 characters with a 72-byte UTF-8 cap; share it securely. Edit the profile to change limits or deactivate staff.
3. Select a staff member’s **Availability** action. Add start/end windows in Pakistan Standard Time. **Save availability** replaces all windows. Removing every window makes the person unavailable.
4. **Rooms** → **Add room** creates a venue. Use the edit button to update the room name or description.
5. **Exams** → **Add exam** records the course, exact start/end time, and one or more room requirements. Each room has its own positive invigilator count. The server rejects overlapping bookings for the same room.
6. **Draft roster** → **Generate draft** allocates against current data. If a draft already exists, explicitly choose **Replace draft** to discard its manual changes. Published history is preserved.
7. Review vacancies and workload distribution. **Assign** fills a vacancy; **Replace** changes an assigned person. Selecting “Leave position vacant” requires **Confirm vacancy**. The server applies the same eligibility rules to every assignment.
8. **Publish roster** opens a review dialog. An incomplete roster requires a checkbox confirming the exact vacancy count. A revision requires a reason. **Confirm publication** creates the immutable version.
9. **Published rosters** shows the latest publication, history selector, workload totals, and publication audit. **Revise latest** copies only the latest publication into the working draft; replacing an existing draft requires confirmation. Give the revision reason when publishing the revised draft.

Edits to staff, availability, rooms or exams mark a saved draft stale. A stale draft has a prominent notice and disabled assignment/publication actions. Regenerate or revise to continue. Concurrent-write conflicts request fresh data and show an explanation rather than silently overwriting another coordinator.

## Staff flow

Sign in with the account provided by the coordinator. **My duties** contains only server-authorized personal published duties, current totals and a publication-history selector. The sidebar provides no coordinator actions.

A new publication refreshes your schedule and shows a dismissible notification if your duties changed. Reconnecting also requests the latest data. Returning to the browser window refetches stale data. If you were disconnected, the latest publication is available on your next visit.

## Roster controls and exports

Use **Group by** to organize the table by date, staff, or room. Date, room and staff filters combine; coordinators can select **Vacancies only**. Search matches course, room or staff. The totals bar always describes the visible positions and assigned hours; vacant hours do not count as anyone’s workload.

CSV/PDF downloads include the date, room and staff filters and always refer to the selected publication. Text search affects the screen only; an inline note makes this distinction explicit. **Print** prints the currently filtered table with navigation and controls removed. Every date/time is shown in Pakistan Standard Time (UTC+05:00).

## Navigation map

```text
/login
  ├─ Coordinator
  │    ├─ /                  Overview
  │    ├─ /staff             Profiles, login provisioning, availability
  │    ├─ /rooms             Exam venues
  │    ├─ /exams             Sessions and required invigilators
  │    ├─ /draft             Generate → review → assign → publish
  │    └─ /published         Latest, history, exports, revisions, audit
  └─ Staff
       └─ /my-duties         Personal published duties and exports
```

An already signed-in user visiting `/login` returns to the appropriate workspace. Staff visiting a coordinator route return to My Duties. The account button signs out and clears cached account data.
