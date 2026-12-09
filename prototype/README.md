# Flowentra CRM prototype

## Launch from a clean checkout

Use the revision linked in the [PD-12 Taiga story](https://tree.taiga.io/project/rumm1-flowentra-1/us/12). If reviewing the pull request, select its head branch on GitHub and choose **Code → Download ZIP**. Extract the ZIP, then open `prototype/index.html` in Chrome or Edge with JavaScript enabled. Open the extracted file in the browser instead of GitHub's source viewer. Keep [styles.css](styles.css) and [app.js](app.js) beside [index.html](index.html).

To use Git with the published review branch:

```sh
git clone --branch pd-12-prototype-demo https://github.com/Rumm1/Flowentra-diploma-crm-ai.git
cd Flowentra-diploma-crm-ai
```

Open `prototype/index.html` from that directory. There is no package install, API key, database or account setup. The application loads three local files and runs offline. If your browser or presentation setup requires HTTP, run `python -m http.server 8000 --bind 127.0.0.1 --directory prototype` from the repository root using Python 3, then open [localhost port 8000](http://127.0.0.1:8000/). Press **Ctrl+C** in that terminal to stop the optional server.

You should see **Client work at a glance** and six navigation sections. If the page is blank, enable JavaScript and confirm you extracted all three files into the same folder. Refresh before starting the walkthrough to restore the initial records.

## Committee demo

Allow about five minutes. Start from a fresh session and follow the steps in order so each later journey can reuse the new client.

| Journey | Actions | Expected result |
| --- | --- | --- |
| 1. Create and find a client | Open **Clients → New client**. Enter `Atlas Bicycle Service`, `demo@atlas.example` and `+15550101003`. Save, then search for `Atlas Bicycle`. | One matching client appears, with the entered email and phone. |
| 2. Move a deal and complete a task | Open **Deals → New deal**. Enter `Annual tune-up contract`, choose Atlas Bicycle Service, set USD `300`, and save. Edit the deal and set the stage to **Qualified**. Open **Tasks → New task**, enter `Send Atlas pricing`, select Atlas, and save. Choose **Complete** on its row. | The deal shows **Qualified**, and the task shows **Done**. |
| 3. Resolve a booking conflict | Open **Calendar → Book appointment**. Choose Atlas and **Avery Chen**, then enter January 12, 2027 at **10:30–11:30** in local time. Submit. After the error, use **11:00–11:30** and save. Choose **Cancel** on the resulting row, then **Cancel demo appointment**. | The first attempt reports a conflict with Avery's seed booking. The adjacent time saves. Cancellation keeps the row with status **Cancelled**. |
| Optional. Review an assistant proposal | Open **AI proposal demo**. Choose **Create a task** and enter `Send a demo follow-up`. Prepare the proposal, inspect its preview and discard it. Repeat, then **Confirm demo action** and open Tasks. | Discard creates no task. Confirm adds one task with the values shown in the preview. |

Wrap up by reloading. A new tab starts with its own seed data, and a reload resets changes. The demo uses the browser's local timezone and synthetic records. Its manager label describes the demo perspective. Authentication, role enforcement, shared or server persistence and a live model are outside this prototype.

For diagrams and design decisions, see the [architecture](../docs/07_Architecture.md), [system context](../diagrams/01_System_Context.svg), [component diagram](../diagrams/03_Component_Diagram.svg) and [PD-09 use-case diagram](https://github.com/Rumm1/Flowentra-diploma-crm-ai/blob/a54e635b4b32f1f21d8ebaef4b59f3c174634962/diagrams/02_Use_Cases.svg). The verified issue tracker for these tasks is the [Flowentra Taiga board](https://tree.taiga.io/project/rumm1-flowentra-1/kanban). The PD-12 brief mentions Jira, but it supplies no Jira project URL.

## Responsive layout and form feedback

The workspace uses a side navigation and tables on desktop. At 740 pixels and below, navigation moves above the content, and each table row becomes a labeled record that fits the screen. Form controls and actions remain reachable in the narrow layouts.

- **Empty search or filter.** Clear filters returns the full list and moves focus to the filter. Client search also shows the query that produced no matches.
- **Invalid record.** Submission focuses the first field that needs attention and shows feedback beside it. The remaining values stay in the form. Try a client phone of `123`, or an overlapping appointment.
- **Proposal loading.** After valid details are submitted, the simulated assistant briefly shows an in-progress state and prevents another submission. Confirmation adds a demo record. Discard clears the preview. Leaving the page during loading cancels preparation.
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
