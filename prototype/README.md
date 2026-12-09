# Flowentra CRM prototype

Open [index.html](index.html) in a modern browser with JavaScript enabled. Keep [styles.css](styles.css) and [app.js](app.js) beside it. The app works offline with sample data. Refreshing the page resets the session.

## Responsive layout and form feedback

The workspace uses a side navigation and tables on desktop. At 740 pixels and below, navigation moves above the content, and each table row becomes a labeled record that fits the screen. Form controls and actions remain reachable in the narrow layouts.

- **Empty search or filter.** Clear filters returns the full list and moves focus to the filter. Client search also shows the query that produced no matches.
- **Invalid record.** Submission focuses the first field that needs attention and shows feedback beside it. The remaining values stay in the form. Try a client phone of `123`, or an overlapping appointment.
- **Proposal loading.** After valid details are submitted, the simulated assistant briefly shows an in-progress state and prevents another submission. Confirmation adds a demo record. Discard clears the preview, and editing a different record or navigating while a proposal is still loading cannot confirm it.
- **Confirmation.** Cancelling an appointment opens a confirmation dialog and preserves its row as history. Assistant proposal confirmation displays the values before applying them.

## PD-11 review evidence

The before screenshots were captured from PD-10 (`ed69e44`). The after screenshots were captured from the PD-11 changes. Chrome 158 was used for both.

| Review | Before | After |
| --- | --- | --- |
| Clients at a 390 px viewport | [Cramped navigation and table overflow](../docs/evidence/pd11/before-mobile.png) | [Navigation on top and readable record cards](../docs/evidence/pd11/after-mobile.png) |
| Empty search at a 1440 px viewport | [Generic message](../docs/evidence/pd11/before-empty.png) | [Query and clear-filter action](../docs/evidence/pd11/after-empty.png) |
| Invalid phone at a 390 px viewport | | [Field message with focus on the phone input](../docs/evidence/pd11/after-validation.png) |

Reviewer walkthrough from a fresh tab:

1. Open all six navigation sections at desktop width and at a width of 320 or 390 pixels. Inspect the heading, controls and records for clipping or horizontal scrolling.
2. In Clients, search for `no such client`. Use **Clear filters** and verify the sample contacts return and focus returns to the search field.
3. Open **New client**. Submit with the name empty, then enter a name and a phone of `123`. Verify focus and the message move to the relevant field. Replace the phone with `+15550101008` and save the record.
4. Prepare a task in **AI proposal demo**. Watch for the loading message and disabled submit action. Discard the proposal, then check Tasks. Repeat and confirm to compare the outcomes.

These browser checks use synthetic data. See the [prototype design notes](../docs/08_UX_Prototype.md) and the [PD-11 Taiga story](https://tree.taiga.io/project/rumm1-flowentra-1/us/11).
