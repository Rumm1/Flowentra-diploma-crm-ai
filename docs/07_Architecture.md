# Flowentra: System Architecture

Task: **PD-03** | Responsible student: **Aitzhan Iliyas**

**PD-09 addition:** [Use cases, role boundaries and FR traceability](#12-pd-09-use-cases-and-functional-requirement-traceability), assigned to Aibek Galmbekov in [Taiga story #9](https://tree.taiga.io/project/rumm1-flowentra-1/us/9). Sections 1-11 preserve the PD-03 design; section 12 supplies the new reviewable use-case model. AI-assisted changes require student verification and independent review by Aitzhan Iliyas.

Status: **proposed architecture, not an implemented or deployed system**. Depends conceptually on the PD-01 scope and PD-02 technology decisions; both require independent review. This task adds only architecture and diagram files to the clean baseline.

## 1. Scope and architectural drivers

Flowentra targets one organization per deployment. Its internal users have fixed `admin`, `manager`, or `employee` roles. Clients are CRM records, not portal accounts. The planned stack is React, a Go REST/JSON backend, and PostgreSQL. The backend must enforce ownership, atomic mutations, retry safety, and employee appointment exclusivity. The optional AI provider is outside the trusted application boundary.

This design serves a small diploma team with limited operational scope. There is no deployed backend, database migration, frontend prototype, or AI service demonstrated by these diagrams. Aibek's new frontend prototype is planned under PD-10; the user confirmed that no current prototype URL is available.

## 2. System context

![System context](../diagrams/01_System_Context.svg)

Editable source: [01_System_Context.dot](../diagrams/01_System_Context.dot). PNG export: [01_System_Context.png](../diagrams/01_System_Context.png).

The context diagram treats Flowentra as one system. Internal staff use its browser interface. An external AI provider receives only the request context that the backend has minimized and authorized. An operator handles configuration, secrets, backups, and deployment. Telegram, WhatsApp, and Instagram appear as dashed future boundaries, not active interfaces. Clients have no direct system access in this MVP.

## 3. Modular monolith and component boundaries

![Component diagram](../diagrams/03_Component_Diagram.svg)

Editable source: [03_Component_Diagram.dot](../diagrams/03_Component_Diagram.dot). PNG export: [03_Component_Diagram.png](../diagrams/03_Component_Diagram.png).

One Go application process contains modules with explicit service interfaces. Modules are code boundaries, not separately deployed services. They share a PostgreSQL database and transaction coordinator. No service mesh, event broker, distributed transaction protocol, or internal HTTP calls are required for the MVP.

| Component | Owns | Interaction and restriction |
| --- | --- | --- |
| React web client | Forms, navigation, validation feedback, timezone display, AI proposal confirmation | Calls `/api/v1`; browser checks improve UX but never authorize an operation |
| HTTP transport | Route binding, JSON decoding, size limits, correlation IDs, response encoding | Rejects unknown fields and malformed inputs; delegates business decisions |
| Authentication and policy | Session validation, fixed roles, current account state, ownership decisions | Actor comes from the validated session, never from a submitted role or model output |
| Identity module | Internal accounts, roles, session revocation | Admin-only account mutations; prevents removal of the last active admin |
| CRM module | Clients, deals, tasks, assignment and transition rules | Shared client directory; employee deals/tasks scoped to self; manager/admin may access all |
| Scheduling module | One employee/client per appointment, UTC intervals, cancellation | Checks business rules and relies on a database exclusion constraint for concurrency |
| Reporting module | Bounded summary queries | Manager/admin only; returns aggregates, not arbitrary SQL execution |
| AI orchestration | Intent parsing, allowed context retrieval, schema checks, proposal lifecycle | Calls policy-protected services; has no generic database query or network-fetch tool |
| AI provider adapter | Provider request/response translation, limits, timeouts | Holds server-side credentials; provider gets neither DB credentials nor user sessions |
| Persistence and transaction boundary | Parameterized queries, migrations, transactions, version checks | No SQL in controllers or model-produced query text; module repositories remain internal |
| Audit module | Actor/action/object/result metadata for mutations and security events | Business audit writes share the mutation transaction; failed audit persistence rolls back writes |
| Diagnostic logging | Request ID, route template, duration, status, error category | Redacts secrets and personal payloads; access restricted to operators |

The intended package structure is `cmd/server` and `internal/{transport,identity,policy,crm,scheduling,reporting,ai,audit,store}`. These paths describe a future implementation; no source tree is claimed to exist. Public service methods accept a validated actor/context. Calling a service from the AI module must execute the same policy as calling it from an HTTP handler.

## 4. Data ownership and persistence

The conceptual records are users, sessions, clients, deals, tasks, appointments, audit events, idempotency records, and AI proposals. UUIDs identify records; fixed role values are not user-editable roles. Deal values use exact decimal storage with one configured deployment currency. Timestamps are UTC instants with explicit display timezone metadata for appointments.

Foreign keys preserve relationships. Client archiving preserves history and blocks new related business records. User deactivation revokes sessions and blocks new assignment; existing records are retained for manager reassignment. Employee-scoped queries filter in SQL before pagination; single-record lookups use the same scope. The application must not load all records and rely on React or the model to hide unauthorized rows.

The shared-client-directory policy is intentional and must be confirmed by the team. It does not imply shared access to every deal, task, or appointment attached to a client. There is no implicit tenant ID supplied by callers because the MVP is one organization; future multi-tenancy requires a reviewed redesign of all keys, policies, storage, and tests.

## 5. Principal request flows

### 5.1 Login and authenticated work

1. The browser submits credentials over HTTPS. There is no public registration.
2. The server applies login rate limits, verifies a password hash, checks account status, and creates a revocable opaque session.
3. The browser stores the short-lived bearer token in memory. Reload requires login in this bounded MVP; tokens are not stored in local storage or URLs.
4. Middleware resolves the current actor for each request. Service policy checks roles and ownership before accessing records.
5. Logout revokes the current session. Deactivation and role changes revoke the affected user's sessions. PD-04 defines the detailed contract.

### 5.2 Appointment creation

1. The actor submits a client, employee, explicit-offset start/end times, display timezone, and idempotency key.
2. Policy checks the actor may book that employee; reference checks require active client and user records.
3. A short transaction obtains the idempotency record, locks/checks relevant reference state, inserts the appointment, appends its audit event, and records the response.
4. A PostgreSQL exclusion constraint rejects overlapping active intervals for the same employee, including competing requests. A prior availability lookup is advisory only.
5. The server returns the committed resource, or a standardized conflict. The same service handles confirmed AI proposals.

### 5.3 Safe AI action

1. A signed-in employee asks to create a follow-up task. The server retrieves only permitted CRM context, with limits and redaction.
2. The provider returns a proposed structured intent, not executable code. The orchestrator validates it against an allowlist and resolves references.
3. The server stores an immutable, expiring proposal bound to the actor, exact arguments, and relevant resource versions. React displays a plain-language summary generated from those validated fields.
4. The actor explicitly confirms that proposal. The server rechecks current account status, permissions, target state, and versions.
5. A short transaction consumes the proposal once and performs the allowed mutation through the normal business service, including audit and idempotency. Stale, denied, or expired proposals make no change.

No database transaction remains open during a provider call or while waiting for human confirmation. Detailed proposed AI contracts and threat cases belong to PD-05; public AI endpoints are deliberately not claimed as part of PD-04's core API.

## 6. Transactions, consistency, and failure boundaries

| Boundary | Proposed behavior |
| --- | --- |
| Single business mutation | Business row, audit event, and successful idempotency result commit atomically |
| Concurrent update | Numeric resource version becomes a strong ETag; mandatory `If-Match` prevents lost updates |
| Booking race | Database exclusion constraint wins; map conflict to HTTP 409 without leaking another client's details |
| Referenced account/client changes | Coordinate row locks so a create cannot pass an active-state check while deactivation/archive commits first |
| Reporting snapshot | Bounded query set in a consistent read-only transaction; no AI interpretation required for counts |
| External provider | Deadline, bounded input/output, no transaction, and no automatic retry of a committed CRM action |
| Unknown mutation outcome | Reuse the same idempotency key; never issue an unrelated duplicate create |
| Database or audit write failure | Roll back mutation and return a retryable server error; do not report success |

The lock order and HTTP mappings must be made explicit in PD-04. A modular monolith simplifies transaction management but does not automatically make every operation atomic or secure.

## 7. Security, privacy, and operations

HTTPS terminates at a configured ingress or reverse proxy. The database is on a private interface and is reachable only by the application and authorized operators. The application uses a restricted database account; migrations use a separate controlled account. Secrets are provided through deployment configuration and excluded from Git. CORS is restricted to the configured frontend origin; bearer tokens are not automatically attached cross-site as cookies would be.

Passwords, session tokens, provider keys, full prompts, and complete CRM records must not enter ordinary logs. Audit records contain actor, action, object identifier, correlation ID, timestamp, outcome, and a minimal field-change description. Operators control audit access and retention. The proposed demo uses synthetic data; retention, provider processing terms, and legal requirements need approval before real personal data is used.

A provider outage disables assistant requests and shows the manual forms. A database outage prevents writes and produces an explicit unavailable response. A failed backup/restore check blocks readiness claims. Health probes, migrations, secret handling, deployment configuration, backup/restore scripts, and monitoring remain implementation work, not delivered capabilities.

## 8. External services and deferred integrations

Only a provider-neutral AI boundary is proposed for the MVP; no vendor is selected or configured here. The React browser must never call the provider directly with a service key. Telegram, WhatsApp, Instagram, outbound email, payment processors, and calendar synchronization are future extensions. The diagram's dashed channel edges are intentionally non-operational. Each channel would need separate identity binding, webhook verification, replay protection, permissions, confirmation design, and platform review.

## 9. Decisions, alternatives, and traceability

| Decision | Reason | Consequence / reconsideration trigger |
| --- | --- | --- |
| Modular monolith | Shared transactions, single deployment, small team | Extract a service only with measured operational or ownership need |
| PostgreSQL relational core | CRM relationships and enforceable interval exclusion | Booking design depends on PostgreSQL features; verify extension availability |
| REST/JSON with OpenAPI | Bounded browser workflows and inspectable contract | Specialized summary endpoints may be needed to limit round trips |
| Revocable opaque sessions | Immediate current-state authorization and simple revocation | Requires a session lookup; token refresh and federated identity deferred |
| Human-confirmed AI mutations | Prevent model output from becoming authority | Additional interaction; tests must cover stale/replayed confirmations |
| Single organization | Keeps the diploma scope bounded | No claim of SaaS tenant isolation |

PD-01 objectives map to the architecture as follows: OBJ-01 to module/API boundaries; OBJ-02 to CRM persistence; OBJ-03 to authentication and policy; OBJ-04 to scheduling constraints; OBJ-05 to the AI boundary; OBJ-06 to isolated task PRs. PD-02 supplies technology reasoning. PD-04 supplies core endpoint and transaction contracts. PD-05 supplies AI threat controls. Changes to an upstream decision require an explicit consistency review before merging dependent PRs.

## 10. Diagram reproduction and verification

The context and component DOT sources are authoritative for their diagrams. Section 12.6 describes the PD-09 use-case sources and exports. With Graphviz installed, run from the repository root:

```sh
dot -Tsvg diagrams/01_System_Context.dot -o diagrams/01_System_Context.svg
dot -Tpng diagrams/01_System_Context.dot -o diagrams/01_System_Context.png
dot -Tsvg diagrams/03_Component_Diagram.dot -o diagrams/03_Component_Diagram.svg
dot -Tpng diagrams/03_Component_Diagram.dot -o diagrams/03_Component_Diagram.png
```

For this task, Graphviz's WebAssembly distribution through `@viz-js/viz` 3.17.0 is used to render the same DOT sources, with `sharp` 0.34.5 converting SVG to PNG. Local verification tools stay outside the task branch. Exports must be visually inspected for readable labels, unambiguous boundaries, and absence of a model-to-database edge. The PR records observed checks; these checks are not runtime architecture tests.

## 11. References and limitations

- PostgreSQL, [Range Types and exclusion constraints](https://www.postgresql.org/docs/18/rangetypes.html), supports the proposed booking integrity approach.
- IETF, [HTTP Semantics, RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html), conditional requests and method behavior.
- OWASP, [LLM application risk guidance](https://genai.owasp.org/llm-top-10/), supports treating model output and retrieved content as untrusted.

References consulted on 2026-10-23. The module decomposition is an original project design judgment prepared with AI assistance, not a copied implementation. No content was restored from the old draft. Student verification, independent architecture review, database tests, frontend agreement, deployment evidence, and real security validation remain outstanding.

## 12. PD-09: Use cases and functional requirement traceability

**Task:** [Revise use-case diagram and FR traceability, PD-09 / story #9](https://tree.taiga.io/project/rumm1-flowentra-1/us/9). **Prepared:** 2026-12-09 (Asia/Qyzylorda, UTC+05:00). **Status:** proposed design, pending student verification and independent review; not runtime evidence or a completed Taiga item.

The inspected `main` baseline is `58a4f2be5a59dd20d72080f6a2d9721fbb9794bd`. It contains the PD-01 through PD-06 artifacts but no `02_Use_Cases` source or export. This change creates that missing model from the current proposal, API and AI design; it does not restore an old draft. The task description still names the older repository URL; this work uses the repository explicitly supplied for this task, `Rumm1/Flowentra-diploma-crm-ai`.

### 12.1 Sources and dependency boundary

- [Project proposal](01_Project_Proposal.md), sections 2 and 6: roles and proposed MVP scope.
- [Backend permission matrix](Backend_Design.md#3-authentication-and-authorization) and [OpenAPI](../api/openapi.yaml): manual operations, fields, ownership and failure behavior.
- [AI design](AI_Integration_and_Security.md), sections 2, 4 and 5: allowlisted intents and confirmed proposal lifecycle.
- [PD-14 requirements at revision b5bbce2][pd09-fr], proposed in [PR #10](https://github.com/Rumm1/Flowentra-diploma-crm-ai/pull/10): the existing functional requirement IDs used below. **PD-14 is unmerged at inspection time.** Its exact revision is linked rather than copying another student's document or inventing replacement IDs. These mappings must be reconciled if PD-14 changes before integration; the requirement text is not claimed to be on `main` or approved.

### 12.2 Diagram and actors

![Flowentra use cases: internal staff, management, optional AI and operator bootstrap](../diagrams/02_Use_Cases.svg)

Editable sources: [Graphviz DOT](../diagrams/02_Use_Cases.dot) and [PlantUML](../diagrams/02_Use_Cases.puml). Visual export: [PNG](../diagrams/02_Use_Cases.png). Both sources use the same actors, UC identifiers, labels and semantic associations. Their layout is allowed to differ; the published SVG and PNG are generated from DOT.

| Actor | Meaning and permitted scope |
| --- | --- |
| Internal user (abstract) | Common participation inherited by all three internal roles; not a fourth assignable role. UC-01 establishes authentication; all other internal-user actions require a current session. |
| Staff / employee (`employee`) | Shared client contact access; own assigned deals, tasks and appointments only. Creation must assign self. No reassignment field, client archive field, organization reports or account administration. |
| Client manager (`manager`) | The assignment's client manager maps to the existing `manager` role. Organization-wide business records, assignment, client archive/restore and bounded reports; no account/role administration. |
| Administrator (`admin`) | Same organization-wide business capabilities plus internal account and fixed role assignment administration. Cannot create custom roles or remove the last active admin. |
| Deployment operator | Operational actor outside CRM roles. Bootstraps the first admin only on an uninitialized deployment; no public signup or implemented CLI is implied. |
| External AI provider | Supporting actor for lookup/summary and candidate generation. Receives minimized authorized context; cannot authenticate as staff, confirm proposals, administer users or mutate the database. |

Clients are contact records, not direct actors or portal users. The three role actors specialize only the abstract internal user; no inheritance between the three roles is asserted. A hollow triangle points to the abstract actor. Plain actor/use-case lines indicate participation, not request order, authorization enforcement or data flow. No `include`/`extend` relationship is used to imply that every manual operation invokes AI or that every proposal is confirmed. Internal permission checks, transactions and audit are constraints, not separate human goals.

### 12.3 Use-case to functional-requirement matrix

Every FR identifier below refers to the pinned [PD-14 specification][pd09-fr]. The requirement groups are linked to their source sections. The matrix records design coverage, not successful execution. `All` means admin, manager and employee **with their different record scopes**. API paths are relative to `/api/v1`.

| Use case | Participating role / scope | Functional requirement mapping | Contract or design entry point |
| --- | --- | --- | --- |
| UC-01: Sign in | All internal roles; valid active account | [FR-AUTH-001][pd09-auth] | `POST /auth/login`; generic failure for invalid/inactive credentials |
| UC-02: View own profile, sign out, change own password | All; self only | [FR-AUTH-002, FR-AUTH-003][pd09-auth] | `GET /auth/me`, `POST /auth/logout`, `PUT /auth/password`; revocation after logout/password change |
| UC-03: Find, create and edit shared client contacts | All; shared contacts, never unrestricted related work | [FR-CLIENT-001, FR-CLIENT-002][pd09-clients]; [FR-RBAC-001, FR-RBAC-003][pd09-rbac] | `GET/POST /clients`, `GET/PATCH /clients/{id}`; contact fields only for employee |
| UC-04: Archive or restore clients | Manager/admin only | [FR-CLIENT-002][pd09-clients]; [FR-RBAC-003][pd09-rbac] | `PATCH /clients/{id}` with `archived`; preserve history, block new links to archived clients |
| UC-05: Create, view and update deals and stages | All; employee self, manager/admin organization-wide | [FR-DEAL-001, FR-DEAL-002][pd09-deals]; [FR-RBAC-002, FR-RBAC-004][pd09-rbac] | `GET/POST /deals`, `GET/PATCH /deals/{id}`; reassignment is UC-08 |
| UC-06: Create, view and update tasks and status | All; employee self, manager/admin organization-wide | [FR-TASK-001, FR-TASK-002][pd09-tasks]; [FR-RBAC-002, FR-RBAC-004][pd09-rbac] | `GET/POST /tasks`, `GET/PATCH /tasks/{id}`; reassignment is UC-08 |
| UC-07: View, book, reschedule and cancel appointments | All; employee self, manager/admin organization-wide | [FR-APPT-001, FR-APPT-002, FR-APPT-003][pd09-appt]; [FR-RBAC-002, FR-RBAC-004][pd09-rbac] | `GET/POST /appointments`, `GET/PATCH /appointments/{id}`; interval/overlap and cancellation rules apply |
| UC-08: Assign or reassign work across the organization | Manager/admin only; active assignment target | [FR-RBAC-002, FR-RBAC-003, FR-RBAC-005][pd09-rbac]; [FR-DEAL-001, FR-DEAL-002][pd09-deals]; [FR-TASK-001, FR-TASK-002][pd09-tasks]; [FR-APPT-001, FR-APPT-003][pd09-appt] | `GET /users/directory`; assignment on deal/task/appointment create or PATCH. The limited directory itself is readable by all authenticated roles. |
| UC-09: View bounded reports | Manager/admin only | [FR-REPORT-001][pd09-report]; [FR-RBAC-001][pd09-rbac] | `GET /reports/summary`; explicit interval up to 366 days, current-state aggregates |
| UC-10: Manage internal accounts and fixed role assignments | Admin only | [FR-RBAC-001, FR-RBAC-003, FR-RBAC-005][pd09-rbac]; [FR-AUTH-002][pd09-auth] | `GET /roles`, `GET/POST /users`, `GET/PATCH /users/{id}`; role change/deactivation revokes sessions and preserves the last active admin |
| UC-11: Request authorized AI lookup or summary | All within scope; report intent manager/admin only; provider supports generation | [FR-AI-001, FR-AI-002, FR-AI-004][pd09-ai]; [FR-RBAC-002][pd09-rbac]; [FR-REPORT-001][pd09-report] | PD-05 lookup, scoped task listing, client summary and report intents; no public AI API yet |
| UC-12: Prepare an AI task or appointment proposal | All within scope; employee assignee must be self; provider supports generation | [FR-AI-001, FR-AI-002, FR-AI-003, FR-AI-004][pd09-ai] | Validated task/appointment candidate -> immutable actor/session-bound proposal; no business write |
| UC-13: Review and confirm or cancel own AI proposal | Original proposing user only, including for manager/admin; no provider participation | [FR-AI-003, FR-AI-004][pd09-ai]; [FR-TASK-001][pd09-tasks]; [FR-APPT-001, FR-APPT-002][pd09-appt] | PD-05 proposal lifecycle: exact fields, five-minute expiry, current permissions/versions, one transactional action on valid confirmation; cancellation performs no business write |
| UC-14: Bootstrap first administrator | Deployment operator only; fresh installation | [FR-AUTH-004][pd09-auth] | Proposed one-time operator CLI; no public endpoint or existing executable |

All 23 functional requirements in the pinned PD-14 revision appear in this matrix. Requirements describing cross-cutting policy deliberately map to multiple use cases. UC-08 represents a privileged goal within the existing create/PATCH operations, not a new endpoint. UC-03 and UC-04 split ordinary contact editing from the restricted archive field of the same requirement.

### 12.4 Core workflows and failure boundaries

1. **Client follow-up:** an active internal user signs in (UC-01), finds or creates a client (UC-03), and creates a deal/task (UC-05/UC-06). An employee assigns self; a manager/admin may choose another active assignee (UC-08). Shared contact access never reveals another employee's restricted work. Updates use the current ETag; missing/stale preconditions cause no change.
2. **Appointment:** the user selects an active client, permitted employee, offset-bearing start/end and display timezone (UC-07). The interval is positive and at most 24 hours. The same employee's overlapping active booking returns `409`; adjacent half-open intervals and different employees are allowed. Rescheduling applies the same constraints to the merged interval. Cancellation preserves history, releases the slot and is terminal; it remains possible for an archived client/inactive employee. These are specified outcomes, not tested database behavior.
3. **Management:** a manager/admin archives/restores a client (UC-04), reassigns work (UC-08) or requests a bounded report (UC-09). An employee is denied those privileged operations/fields. Only an admin can manage accounts and role assignments (UC-10); manager access to all business records does not grant account administration. Account changes revoke sessions as specified, and the last active admin is protected.
4. **AI lookup:** a current user requests an allowed lookup/summary (UC-11). Services filter records before provider exposure and recheck access before display. Employee report requests are denied. Answers reference authorized sources; report numbers come from the reporting service. Ambiguity leads to clarification, and unavailable/invalid AI output offers the ordinary authorized view/form.
5. **AI-assisted creation:** the user requests one task or appointment proposal (UC-12). The server validates fields and references, then presents the exact canonical details. The user reviews and confirms or cancels their own proposal (UC-13). Only valid explicit confirmation rechecks current rights/state/versions and calls the ordinary task/scheduling service. Cancelled, expired, stale, altered or cross-user proposals create no business record. Replay/concurrent confirmation must resolve to one committed result. The external provider cannot confirm; manual UC-06/UC-07 remain available during provider outage, provided the core application/database is available.
6. **Initial installation:** an authorized deployment operator provisions the first admin (UC-14), then internal account administration uses UC-10. The bootstrap path refuses reuse once an admin exists. Exact CLI invocation and initial-password handoff remain unresolved in the source design.

### 12.5 Acceptance and review checklist

These checks make PD-09 reviewable. Runtime scenarios below remain **planned, unexecuted** because the repository has no application implementation.

| Taiga acceptance criterion | Artifact evidence | Review / verification method |
| --- | --- | --- |
| Client manager, admin and staff activities represented correctly | Both sources, actor scope table, UC-01 through UC-13 | Compare all role associations and constraints against the PD-04 permission matrix; explicitly deny employee archive/reassignment/report and manager account administration |
| At least one relevant use case maps to a functional requirement | Section 12.3 maps 14 UCs to all 23 existing FR IDs; e.g. UC-07 -> FR-APPT-001/002/003 | Follow the pinned PD-14 links and verify IDs and meaning; recheck after changes to PR #10 |
| Editable sources and visual diagram aligned | DOT + PUML + generated SVG/PNG | Check matching UC labels, actor associations and three generalizations; render both sources, regenerate published exports from DOT and inspect readability |
| Core flow boundaries preserved | Section 12.4 and diagram legend | Planned runtime cases: cross-owner access -> safe `404`; forbidden field -> `403`; competing overlap -> one success/one `409`; stale update -> `412`; AI no-click/cancel/expired/replay -> no unauthorized or duplicate write |

The delivery requires a real task-branch commit and PR, student verification, and independent review by Aitzhan Iliyas (`Rumm1`, verified repository owner), followed by the PR link on the Taiga story. AI assistance is disclosed here; this artifact does not certify independent student authorship, reviewer approval, or compliance with the original past deadline. Actual commit timestamps and check results belong in the PR. Keep the story out of Done until its review and verification conditions are satisfied.

### 12.6 Reproduction and source synchronization

Edit the DOT and PUML together. Preserve UC identifiers when changing wording; update section 12.3 and both sources whenever role participation changes. The DOT controls the published image layout. From the repository root, a native Graphviz installation can regenerate exports:

```sh
dot -Tsvg diagrams/02_Use_Cases.dot -o diagrams/02_Use_Cases.svg
dot -Tpng diagrams/02_Use_Cases.dot -o diagrams/02_Use_Cases.png
```

PD-09 uses the same isolated renderer versions as PD-03: `@viz-js/viz` 3.17.0 (Graphviz WebAssembly) renders DOT to SVG; `sharp` 0.34.5 renders that SVG to PNG at 144 DPI. Native Graphviz/font differences can change pixel layout without changing semantics. Dependencies, tool binaries and temporary previews remain outside the task commit. To reproduce that export path in an isolated directory, install those two exact packages, then run the following as an `.mjs` file in that directory, passing the repository root as the first argument:

```js
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { instance } from '@viz-js/viz';
import sharp from 'sharp';
const base = resolve(process.argv[2], 'diagrams/02_Use_Cases');
const viz = await instance();
const svg = viz.renderString(await readFile(`${base}.dot`, 'utf8'), { format: 'svg' });
await writeFile(`${base}.svg`, svg);
await sharp(Buffer.from(svg), { density: 144 }).png().toFile(`${base}.png`);
```

PlantUML 1.2025.10 with its embedded Smetana layout checks the alternate source without a native Graphviz executable. Keep its preview separate from the published DOT exports:

```sh
java -jar /path/to/plantuml-1.2025.10.jar -checkonly diagrams/02_Use_Cases.puml
# Choose an absolute scratch-directory path for -o:
java -jar /path/to/plantuml-1.2025.10.jar -tsvg -o /absolute/scratch/pd09-preview diagrams/02_Use_Cases.puml
git diff --check
```

Inspect both renderings for role scope, readable labels and containment. In the SVG, each `UC01` through `UC14` must appear once as a use-case node; there must be 19 participation edges and three actor generalizations, with no provider-to-confirmation edge. Layout-only invisible edges do not represent participation. Check all 14 UC rows and every FR identifier against the pinned requirement revision. These are static artifact checks, not API, database, frontend or AI acceptance tests.

Notation references consulted on 2026-12-09: [PlantUML use-case syntax](https://plantuml.com/use-case-diagram) and [Graphviz arrowhead shapes](https://graphviz.org/docs/attrs/arrowhead/). These explain rendering notation; the project's role and workflow decisions come from the repository sources listed in section 12.1.

[pd09-fr]: https://github.com/Rumm1/Flowentra-diploma-crm-ai/blob/b5bbce29ba7385f8a5ca53d2f7177ae499049caa/docs/06_Requirements.md
[pd09-auth]: https://github.com/Rumm1/Flowentra-diploma-crm-ai/blob/b5bbce29ba7385f8a5ca53d2f7177ae499049caa/docs/06_Requirements.md#51-authentication
[pd09-rbac]: https://github.com/Rumm1/Flowentra-diploma-crm-ai/blob/b5bbce29ba7385f8a5ca53d2f7177ae499049caa/docs/06_Requirements.md#52-role-based-access-control-and-identity-administration
[pd09-clients]: https://github.com/Rumm1/Flowentra-diploma-crm-ai/blob/b5bbce29ba7385f8a5ca53d2f7177ae499049caa/docs/06_Requirements.md#53-client-management
[pd09-deals]: https://github.com/Rumm1/Flowentra-diploma-crm-ai/blob/b5bbce29ba7385f8a5ca53d2f7177ae499049caa/docs/06_Requirements.md#54-deal-management
[pd09-tasks]: https://github.com/Rumm1/Flowentra-diploma-crm-ai/blob/b5bbce29ba7385f8a5ca53d2f7177ae499049caa/docs/06_Requirements.md#55-task-management
[pd09-appt]: https://github.com/Rumm1/Flowentra-diploma-crm-ai/blob/b5bbce29ba7385f8a5ca53d2f7177ae499049caa/docs/06_Requirements.md#56-appointment-scheduling
[pd09-report]: https://github.com/Rumm1/Flowentra-diploma-crm-ai/blob/b5bbce29ba7385f8a5ca53d2f7177ae499049caa/docs/06_Requirements.md#57-reporting
[pd09-ai]: https://github.com/Rumm1/Flowentra-diploma-crm-ai/blob/b5bbce29ba7385f8a5ca53d2f7177ae499049caa/docs/06_Requirements.md#58-ai-assistant
