# Flowentra CRM prototype

The PD-10 prototype demonstrates a manager's day in a small service business using sample CRM records. The [setup and demo guide](../prototype/README.md) includes clean checkout instructions, timed demo steps and expected results. Start by opening [prototype/index.html](../prototype/index.html) in a browser with JavaScript enabled. The same tab keeps your changes while you switch sections. Reloading restores the sample data.

| Journey | What to demonstrate |
| --- | --- |
| Client follow-up | Open Clients, add a contact, edit its email, then find it by name. |
| Deal and task tracking | Create a deal linked to a client and move it to Qualified. Open Tasks, create a follow-up and mark it Done. |
| Appointment scheduling | Book for an employee. Show the overlap message for an occupied time, choose a free interval, then reschedule or cancel the booking. |
| Assistant confirmation | Prepare a simulated task or appointment proposal, compare the preview with the form, then confirm or discard it. Check the relevant list for the result. |

The screen displays **Interactive prototype** and identifies the sample manager view. Records live in browser memory. Appointment times use the browser's local timezone. The assistant prepares a deterministic preview from form inputs. The prototype has no backend, server persistence, login or permission enforcement, or AI provider.

PD-10 adds a new static prototype because the supplied repository baseline did not contain the earlier prototype. The HTML, styles and JavaScript are self-contained. The source covers the proposed browser journeys documented in the [MVP proposal](01_Project_Proposal.md), the [backend design](Backend_Design.md) and the [assistant design](AI_Integration_and_Security.md). Use the [PD-10 Taiga story](https://tree.taiga.io/project/rumm1-flowentra-1/us/10) to find the code review and demonstration evidence.

## Desktop evidence

- [Client created, edited and found by search](evidence/pd10/clients.png)
- [Deal linked to the client and moved to Qualified](evidence/pd10/deals.png)
- [Task completion](evidence/pd10/tasks.png)
- [Saved appointment next to the seed bookings](evidence/pd10/calendar.png)
- [Assistant proposal awaiting confirmation](evidence/pd10/assistant.png)

The prototype was prepared with AI assistance. The responsible student and independent reviewer should verify these journeys directly.
