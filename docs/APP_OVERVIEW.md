# CampusConnect — Application Overview, Features, and Requirements

- **Institution:** Faculté Polydisciplinaire de Khouribga (FPK), Université Sultan Moulay Slimane (USMS)
- **Academic context:** SIIA, semester 9, academic year 2026–2027
- **Updated:** 2 December 2026
- **Code baseline reviewed:** `02d945c`
- **Interface language:** French

This document summarizes what CampusConnect does, its users, its current implementation, and the functionality required by the original *Cahier des Charges Fonctionnel et Technique — CampusConnect FPK*. It also records the changes explicitly requested during development.

**Public website:** https://campusconnect-fpk-mvp1-2026.beigeraspberry3.chatgpt.site

**Source repository:** https://github.com/Mo-prt/CompusConnect

Implementation status describes code present in the repository. It does not replace acceptance by the team or professor, verification of the real Supabase configuration, or production testing with actual users.

## 1. What the application is for

CampusConnect is a centralized academic and student-life portal for the FPK. It brings together information previously scattered across physical noticeboards, messaging groups, social networks, and separate documents.

The platform helps students:

- Find their department, its head, their modules, and their weekly timetable.
- Receive teacher announcements and access course materials.
- Submit and track academic or technical complaints.
- Discover campus events and manage their registrations.
- Read campus news and use lost-and-found services.
- Search and share learning resources across programs.
- Collaborate on projects and exchange study equipment.
- Locate campus facilities and obtain source-based information through FPK GPT.

The original specification divides delivery into three incremental MVPs. MVP1 remains the foundation; the repository also contains implementations and early versions of later-phase services.

## 2. Requirements and implementation at a glance

| Requirement | Phase | Required functionality | Current position |
| --- | --- | --- | --- |
| **F01 — Authentication by program** | MVP1 | Secure accounts, roles, profiles, and academic information filtered by filière. | Implemented. Includes email confirmation support, password recovery, and student program changes from the profile. |
| **F02 — Department, modules, timetable** | MVP1 | Department-head information, module catalog, weekly timetable, current PDF, and visible updates. | Implemented. Includes scoped academic editing and server-generated PDFs. Initial academic records must be configured. |
| **F03 — Events** | MVP1 | Filtered catalog, details, registration/withdrawal, organizer management, and participant updates. | Implemented, with transactional capacity checks and SSE participant updates. |
| **F04 — Announcements, documents, complaints** | MVP2 | Teacher communications, course downloads, complaint submission and tracking. | Application routes and interfaces are implemented. Requires the relevant tables, staff assignments, files, and end-to-end acceptance. |
| **F05 — News and Lost & Found** | MVP2 | Campus news and lost/found announcements with photos, status, location, and contact information. | Implemented. Public news also supports visitors without accounts. |
| **F06 — Smart Library and collaboration** | MVP2 | Resource search, bibliographic information, sharing, and interdisciplinary projects. | Implemented interfaces and backend paths. Catalog quality, search acceptance, and collaboration scenarios require team validation. |
| **F07 — FPK GPT and recommendations** | MVP3 | Source-grounded conversational AI and personalized resource/event suggestions. | Partial target fulfillment. Source search, history, citations, feedback, and rule-based recommendations exist. The external AI service and its benchmark are pending. |
| **F08 — FPK Map and Marketplace** | MVP3 | Interactive campus locations and equipment exchange, loan, donation, or sale listings. | A schematic map and transactional Marketplace exist. Real location coverage and complete acceptance remain to validate. |

**Status rule:** an existing screen is evidence of implementation, not proof that every acceptance criterion or deployment dependency has been satisfied.

## 3. Users and permissions

| User | Main capabilities |
| --- | --- |
| **Public visitor** | Discover the FPK, browse published news and its images, and consult published events without signing in. |
| **Student** | Manage their own profile and filière, view the corresponding academic content, register for events, access authorized resources, submit complaints, and use student services. |
| **Teacher** | View assigned teaching, manage authorized modules and sessions, publish module announcements and documents, and handle permitted complaints. |
| **Department head** | Access their department's academic perimeter and maintain authorized department, head, module, and timetable information. |
| **Organizer** | Create and manage their own events, see their participants, and publish campus news. |
| **Administrator** | Use the global permissions implemented by the API and administer reference data and role assignments. A complete account-management back office is not implied. |

A user can have several roles. Choosing an interface changes the workspace being displayed; it does not grant a new role. Privileged roles come from `roles` and `user_roles` in Supabase.

Student self-service program changes do not move a teacher's or department head's privileged academic assignment. Accounts with teaching/head roles keep an administration-managed assignment, except for existing administrator permissions.

## 4. Main screens and navigation

| Screen / French label | Purpose |
| --- | --- |
| **Accueil** | Public introduction, faculty photograph, latest news, events, and access to account pages. |
| **Découvrir la FPK** | Public faculty, department, and active-program information. |
| **Actualités** | Campus-news listing, category/keyword filter dialog, and complete articles. |
| **Créer un compte** | Student registration with university email, password confirmation, and program selection. |
| **Se connecter** | Email/password authentication. |
| **Mot de passe oublié / Nouveau mot de passe** | Email recovery request and temporary reset form. |
| **Choix du profil** | Selection among the workspaces already authorized for the account. |
| **Tableau de bord** | Personalized shortcuts, today's classes, announcements, documents, and event registrations. |
| **Mon département** | Department presentation, head, contacts, programs, and academic guidance. |
| **Modules** | Modules belonging to the selected authorized program and semester. |
| **Emploi du temps** | Weekly classes, room/time changes, PDF download, and printing. |
| **Mon profil** | Name and program settings; email and role information remain protected. |
| **Espace enseignant / Gestion pédagogique** | Teaching assignments and authorized academic editing. |
| **Espace organisateur** | Event creation, editing, publication, cancellation, and participant monitoring. |
| **Événements / Mes inscriptions** | Event discovery, details, registration, and withdrawal. |
| **Annonces** | Targeted teacher communications. |
| **Documents de cours** | Authorized course, TD, TP, and other learning materials. |
| **Réclamations** | Submission, status tracking, exchanges, and staff handling. |
| **Smart Library** | Resource search, metadata, file downloads, and external links. |
| **Lost & Found** | Lost/found declarations and return/closure tracking. |
| **Collaboration** | Projects, membership, discussions, and shared resources. |
| **FPK GPT / Pour vous** | Source-based assistance, conversations, feedback, and recommendations. |
| **FPK Map** | Schematic campus locations and place details. |
| **Marketplace** | Equipment listings, requests, owner decisions, and closure. |
| **Aide & confidentialité** | Account, access, privacy, and service guidance. |

## 5. MVP1: accounts, profiles, and academic access — F01

### 5.1 Student registration

Registration collects the student's full name, university email, password, confirmation, and active program.

- The implemented email format is `prenom.nom@usms.ac.ma`, with hyphenated name components supported.
- Emails are normalized before validation.
- Passwords must contain 8–128 characters and satisfy any additional Supabase password policy.
- Supabase Auth manages account creation and password verification/storage.
- Email confirmation is supported when enabled in the Supabase project.
- Public registration grants the default student role. It cannot create a teacher, organizer, head, or administrator through a browser-supplied role.

The university-email pattern is a project decision. Possession of the address must be checked through the configured confirmation flow; a syntactically valid address alone does not establish ownership.

### 5.2 Login and sessions

Login asks for **email and password only**. The server reads the program and roles from the stored profile. Supplying a different program in the login request does not change the assignment.

Access and refresh tokens are kept in HttpOnly, Secure cookies with SameSite protection. They are not returned to frontend JavaScript as ordinary JSON fields or stored in `localStorage`. The server checks account status, identity, roles, and resource permissions.

Staff accounts can use institutional addresses such as `a.nom@usms.ma`; the address format itself grants no privilege. Staff users, profiles, roles, departments, and module/session assignments must be provisioned correctly.

### 5.3 Changing the student's program after registration

The latest requested behavior is implemented in **Mon profil**:

1. Load the authenticated profile and available active programs, independently of the academic bootstrap.
2. Let the student choose a filière and save the form.
3. Validate the program on the server.
4. Update `profiles.program_id` and the matching `department_id` together, in that user's row.
5. Return the updated user and reload the semester, modules, timetable, and workspace data.

This works for a student whose initial profile has no program. Old academic content is cleared after a successful change. If reloading fails, the saved assignment remains and the interface offers a retry rather than displaying the previous program's modules.

The profile operation does not change other accounts, roles, passwords, or the read-only email field. A saved nonempty assignment takes precedence over old signup metadata on later logins.

The timetable's display controls remain scoped to the stored academic assignment. Persistent program changes are made through the profile form.

### 5.4 Forgotten-password recovery

The recovery flow is an added account feature requested during development:

1. The user submits their email from **Mot de passe oublié ?**.
2. The Worker creates a PKCE verifier/challenge and asks Supabase Auth to send the recovery link.
3. The site displays a generic acknowledgement that does not reveal whether the account exists.
4. The email returns to `/api/auth/recovery/callback`; the server checks the initial proof and exchanges the code using PKCE.
5. A dedicated temporary authorization allows the user to set and confirm a new password.
6. The server requests the password change, clears local cookies, and requests global sign-out before returning the user to login.

The initial proof lasts 20 minutes; the reset-form authorization lasts at most 10 minutes. Provider expiry can be shorter. The flow should be completed in the same browser and on the same site origin. It grants no new role and does not reveal the old password.

The proofs are signed, not encrypted by that signing mechanism. HTTPS and protected cookies remain important. Existing JWTs may remain valid until expiry even after global sign-out. Actual email delivery, authorized redirect URLs, and SMTP configuration require verification in Supabase.

## 6. MVP1: department, modules, and timetable — F02

### Department and module information

Students can consult the department presentation, head/coordinator, institutional contacts, office/reception information, and academic guidance. Module information includes code, title, objectives or description, weekly hours, semester, and responsible teacher.

The records come from the existing relational database. An active catalog entry is **3IA — Ingénierie informatique et intelligence artificielle**. Labels are read from the catalog, while relationships use stable UUIDs.

### Weekly timetable and PDF

- Filter by authorized program and semester, then move between weeks.
- Display recurring weekly classes and date-specific sessions.
- Show time, module, teacher, room, and session type.
- Identify recorded timetable changes.
- Generate an authenticated PDF of the selected week on the server.
- Optionally download an original PDF attached to the current timetable.
- Print with a suitable light background.

The generated PDF reflects the current data and selected week. An attached original file must be republished when its official version changes; it is a separate resource. The generated document is not presented as an administratively signed certificate.

### Academic editing

Authorized teachers, heads, and administrators can edit existing academic records within their perimeter. Edits cover module information and session day, times, room, optional date, type, note, and permitted assignments. Department/head information has its own authorization rules.

Teacher reassignment requires the competent head or administrator. A session must have valid times, and a date-specific session must match its weekday. Changes retain a timestamp and the last previous values; this is not a complete historical audit trail.

Initial programs, semesters, rooms, modules, relationships, and current timetables are configured in Supabase. A complete reference-data creation wizard is not part of the delivered interface.

## 7. MVP1: events and registrations — F03

### Event discovery

The catalog supports category, date, and program filters. Event details include a formatted description, dates, times, campus location, organizer, capacity, and registration information. Published events can be consulted publicly; student registration requires authentication.

Categories include conferences, workshops, competitions, and associative activities. Events can target several programs, or all active programs when no target is selected.

### Organizer tools

The main event form contains title, date, start/end times, place, and description. Advanced options contain category, capacity, draft/publication status, end date, and target programs. Existing options are preserved when editing.

- Title: 5–160 characters; place: 3–160 characters.
- Description: at least 20 visible characters, with controlled formatted content.
- A new/saved event must start in the future and end after it starts.
- Capacity can be unlimited or an integer from 1 to 10,000.
- Capacity cannot be reduced below the active registration count.
- Times follow `Africa/Casablanca`, including date-specific offset changes.
- Owners or administrators can edit or logically cancel events.

### Registration integrity

Students register or withdraw through server-controlled operations. PostgreSQL functions lock the event row and check account status, student role, target program, publication, date, duplicate registration, and capacity within the transaction.

The unique event/student relationship prevents duplicates. Withdrawal before the event retains a cancelled record; re-registration can reactivate it. Cancellation retains registration history.

### Participant monitoring

Only the event's organizer-owner or an administrator can see participant names, emails, programs, and registration dates. SSE sends updates after the server detects a change, with checks every second and automatic reconnection. Monitoring pauses when the tab is hidden and stops when the view closes or access is revoked.

This is near-real-time polling behind an SSE stream. It does not use Supabase Realtime and does not promise zero latency.

## 8. MVP2: teaching and community services — F04–F06

### F04 — Teacher announcements

Authorized teachers publish module-related announcements for the associated programs, such as timetable changes, assessment information, project instructions, or teaching guidance. Access and publication rights follow module responsibility and department rules.

### F04 — Course documents

Course materials are organized by module and program. Supported categories include courses, TD, TP, exams, handouts, and other materials. Teachers upload and publish authorized files; eligible students download them after a server-side access check.

Uploads are private. The application accepts PDF, PNG, JPEG, and WebP with signature/type checks and an application limit of 10 MB. A file becomes shareable through an authorized content relationship, not simply through knowledge of its ID.

### F04 — Complaints

Students submit academic or technical complaints, optionally linked to a module, and follow the exchanges and status. Permitted staff can review and resolve/reject cases.

The implemented transitions include `submitted → under_review/rejected` and `under_review → resolved/rejected`. Academic complaints with a module can be assigned to its eligible responsible teacher. The browser cannot choose an arbitrary handler. Other students cannot read the complaint.

### F05 — Campus news

Authorized publishers create campus news with formatted text and an optional cover image. Published stories are visible to visitors as well as members. Drafts, future publications, and withdrawn articles are excluded from public access.

The landing page displays up to three latest published stories immediately after the main faculty banner. The **Filtrer** button opens category and keyword controls. Image routes verify the article's published status while the storage bucket stays private.

Compatibility with an older news schema without a category column is supported; in that configuration, the available category is **Vie du campus**.

### F05 — Lost & Found

Members can declare lost or found objects with description, optional photo/date, campus location, and contact information intended for sharing. Search/filtering supports discovery. The author or administrator can mark a declaration returned or closed.

### F06 — Smart Library

The library supports books, articles, project reports, course references, websites, and other resources. Records can include title, authors, description, file, or external URL. Search/filtering and access to the actual resource support the specification's documentary-search goal.

Resources can be shared with all students, restricted to a program, or private, according to implemented permissions. Consultations can be recorded. The quality and coverage of the populated catalog still need acceptance testing.

### F06 — Inter-program collaboration

Users can create or discover projects, join open spaces, exchange messages, and share files or eligible library resources. Posting requires the appropriate membership/ownership rights. A creator or administrator can close a project while preserving its history.

Private library resources cannot be made public to a collaboration space merely by submitting their IDs.

## 9. MVP3: assistance, recommendations, map, and Marketplace — F07–F08

### F07 — FPK GPT

**Required target:** a source-grounded conversational assistant connected to modules, timetables, announcements, events, and learning resources, with explicit abstention when information is unavailable.

**Current behavior:** an assistant interface, account-owned conversation history, source citations, feedback, and source-search responses are implemented. The default mode uses accessible source excerpts and keyword matching. It does not call a language model.

A connector is prepared for a future FastAPI service using server-side `FASTAPI_URL` and `FASTAPI_TOKEN`. Only already-authorized sources are sent to that service, and cited IDs are checked against that source set. The external AI API was confirmed not ready; a complete deployed RAG system is therefore not claimed.

### F07 — Recommendations

The current `content-rules-v1` implementation ranks accessible library/shared resources and eligible upcoming events using correspondence with module titles. It returns up to three suggestions when candidates exist and records feedback.

The specification calls for broader personalization using program, semester, registration history, and library consultations. The current rule-based implementation and available feedback provide a starting point; the final personalized AI behavior must be evaluated.

### F07 — Required AI evaluation

The original acceptance targets remain:

- A benchmark of **50 representative questions**.
- Source-linked answers and explicit abstention when appropriate.
- **At least 80% relevance/correctness** on the agreed benchmark.
- Source-grounded responses in **under four seconds**.
- **At least three relevant recommendations** for the acceptance scenarios.
- Relevant/not-relevant feedback for answers and recommendations.

These are specification targets, not measured results achieved by the current fallback search. A candidate list shorter than three does not satisfy the recommendation acceptance criterion by itself.

### F08 — FPK Map

The interface displays a schematic campus layout with configured markers, place selection, search, building/floor details, and descriptions. Locations can represent classrooms, amphitheaters, laboratories, departments, library, and campus services.

Actual locations and schematic coordinates must be populated and verified. Full coverage, a reliable faculty-approved layout, and event-to-location information require validation. External road navigation and GPS routing are outside scope.

### F08 — Student Marketplace

Students can publish equipment listings for sale/cession, loan, donation, or exchange, with description, condition, category, optional photo, and price where applicable. Prices use MAD.

Other eligible users can request available items. Owners can accept/reject requests and complete an accepted exchange; requesters can cancel active requests. The backend uses SQL transactions and listing locks to coordinate competing requests. Listings can be completed or withdrawn while retaining transaction history.

The platform coordinates peer-to-peer exchanges. Banking payments and delivery logistics are outside scope.

## 10. Public access, design, and shared interface behavior

The public landing page uses the FPK faculty photograph and the CampusConnect identity. Public visitors can discover the faculty and read published news/events. Personal profiles, course files, complaints, participant lists, and conversations remain protected.

The interface is responsive and provides a persistent light/dark switch. Dark mode is the default. Theme preference is stored locally and applied before rendering; authentication tokens are handled separately through protected cookies.

| Design element | Current reference |
| --- | --- |
| Dark page background | `#101B20` |
| Dark surface/cards | `#19292F` |
| Dark navigation | `#0D171C` |
| Gold accent in dark mode | `#D9A441` |
| Main light-mode background | `#FBF7F0` |
| Light-mode text | `#203036` |

Event descriptions, teacher announcements, and news have a visual text editor with emphasis, headings, lists, and safe links. Content is stored in a controlled structured format and escaped during rendering. It is not arbitrary executable HTML.

Missing records produce empty/error states rather than invented people, counts, course sessions, or news. Keyboard/mobile behavior still requires device-level acceptance testing; no accessibility certification is claimed.

## 11. Technical architecture and technology choices

```mermaid
flowchart TD
    Browser[Browser: HTML, CSS, JavaScript]
    Server[Application API and resource handler]
    Auth[Supabase Auth]
    Rest[PostgREST and SQL functions]
    Database[(PostgreSQL)]
    Storage[Private Supabase Storage]
    AI[Optional future FastAPI AI service]
    Browser -->|Same-origin requests and cookies| Server
    Server --> Auth
    Server --> Rest
    Rest --> Database
    Server --> Storage
    Server -. Authorized source excerpts .-> AI
```

| Layer | Actual technology | Reason / consideration |
| --- | --- | --- |
| Frontend | HTML, CSS, native JavaScript | Implements the portal without a frontend framework; a component framework could help if complexity grows. |
| Current server | Cloudflare Worker, ES modules | Serves the interface and API with centralized validation and permissions. |
| Alternative hosting adapter | Vercel Node.js 24 Web Handler | Reuses the application through `api/index.mjs` and `server/vercel.mjs`; deployment/account connection remains separate. |
| Identity | Supabase Auth | Delegates password handling, email confirmation, session renewal, and recovery to the identity service. |
| Database | PostgreSQL through Supabase/PostgREST | Fits the relational academic model and transactional registrations/Marketplace operations. |
| Files | Private Supabase Storage | Supports controlled uploads and downloads. |
| Build | Node.js 24.x and esbuild | Produces `dist/server/index.js` with embedded frontend resources. |
| PDF | pdf-lib 1.17.1 | Generates timetable downloads server-side. |
| Participant updates | SSE | Fits server-to-browser changes without a full bidirectional messaging protocol. |
| Tests | Node Test Runner and PGlite | Exercises JavaScript and SQL functions with controlled service fixtures. |

The actual implementation does not use React, Laravel, MySQL, or Sanctum. Those were possible/recommended stack choices in the mission context; the implemented architecture evolved to JavaScript, Workers, and the existing Supabase database. The external FastAPI service is an integration target, not a currently confirmed live dependency.

## 12. Data model and important relationships

| Domain | Main data and relationships |
| --- | --- |
| Identity | `auth.users`, `profiles`, `roles`, `user_roles`; a profile uses the Auth user's UID. |
| Departments/programs | `departments`, `department_heads`, `programs`; the profile references its program and department. |
| Modules | `modules`, `program_modules`, `semesters`; modules can be shared between programs. |
| Timetables | `timetables`, `timetable_sessions`, `classrooms`; publication/current status determines the planning being read. |
| Events | `events`, `event_program_targets`, `event_registrations`; one registration relationship per event/student. |
| Teaching and documents | Teacher announcements, course-document records, file metadata, and resource audiences. |
| Community | News, lost/found records, complaints/messages, collaboration spaces, members, discussions, and shared resources. |
| Advanced services | Library resources/consultations, conversations/messages/citations/feedback, recommendations, locations, listings, and transactions. |

The application adapts to existing Supabase tables. It does not install a separate replacement academic database. Stable IDs preserve relationships when a catalog label changes.

The compatibility migration provides these core SQL functions:

- `campus_existing_ensure_profile`
- `campus_existing_save_event`
- `campus_existing_register`
- `campus_existing_cancel_event`

Additional service migrations provide supplementary tables, private-storage support, and transactional operations. Historical compatibility objects may remain even when their old screens/routes have been removed.

## 13. Main API families

All routes below use the `/api` prefix. Private operations require a valid session and server-side permission checks.

| Family | Representative routes |
| --- | --- |
| Public content | `GET /public`, `/public/news/:id`, `/public/news/:id/cover` |
| Accounts | `GET /auth/me`; `POST /auth/register`, `/auth/login`, `/auth/logout` |
| Recovery | `POST /auth/recover`; `GET /auth/recovery/callback`, `/auth/recovery`; `POST /auth/password` |
| Profile | `GET /profile`, `PUT /profile` |
| Academic data | `GET /bootstrap`, `/campus`, `/academic/manage` |
| Academic editing | `PATCH /academic/departments/:id`, `/academic/heads/:id`, `/academic/modules/:id`, `/academic/sessions/:id` |
| Timetable files | `GET /academic/timetable.pdf`, `/academic/timetable-file` |
| Events | `POST /events`; `PUT/DELETE /events/:id`; `POST/DELETE /events/:id/register` |
| Participants | `GET /events/:id/participants`, `/events/:id/participants/stream` |
| Teaching/files | `POST /announcements`, `/documents`, `/uploads`; `GET /files/:id` |
| Complaints | `POST /complaints`; `GET/PATCH /complaints/:id`; `POST /complaints/:id/messages` |
| News and Lost & Found | `POST /news`, `/lost-found`; `PATCH /lost-found/:id` |
| Library/collaboration | `/library`, `/collaboration`, and their view, membership, discussion, and resource operations |
| Assistant/suggestions | `/assistant`, conversation/message feedback routes, `/recommendations` |
| Locations/Marketplace | `/locations`, `/marketplace`, request and transaction-status operations |

Detailed fields, HTTP methods, and permissions are documented in [API.md](https://github.com/Mo-prt/CompusConnect/blob/main/docs/API.md). Errors are returned as sanitized JSON messages. Common statuses include 400 for invalid input, 401/403 for identity/permission failures, 404 for absent resources, 409 for business conflicts, and 502/503 for provider/configuration problems.

## 14. Security and privacy requirements

The specification requires coherent profiles/permissions, protected routes, password hashing, responsive access, and limited personal-data collection. Demonstrations should use fictitious or appropriate public data.

Current protections include:

- Password handling through Supabase Auth.
- Protected cookies and server-side identity/status checks.
- Ownership, role, program, department, and resource-audience checks.
- Server-side input validation and origin checking for writes when the Origin header is provided.
- SQL constraints and transactions for concurrent operations.
- Private file storage, type/signature validation, and authorized retrieval.
- Escaped/structured user text and a content-security policy.
- Sanitized provider errors and bounded upstream requests.
- Server credentials excluded from frontend responses and Git.

The server key has elevated privileges, so correct application authorization is essential. Local `.env` and `.dev.vars` files remain ignored by Git; production values belong in hosting secrets. Secrets must never be copied into this document, public URLs, or repository examples.

The current code does not establish a complete audit history, a dedicated rate limiter for every route, an independently audited security posture, or a configured institutional backup/retention policy. These operational matters remain to organize and verify.

## 15. Installation and configuration

### Required preparation

1. Install Git and Node.js **24.x**.
2. Obtain access to the repository and the intended Supabase project.
3. Verify the existing relational schema and prepare the academic reference records.
4. Apply the required compatibility migrations in the correct project:
   - `supabase/migrations/20261111000100_existing_schema.sql` for the MVP1 core.
   - `supabase/migrations/20261116000100_campus_services.sql` for the additional services.
5. Prepare active staff profiles, roles, module/session assignments, and the private storage bucket.
6. Configure Auth redirect URLs and email delivery.

The test schema under `tests/helpers/` is a test reproduction, not a production database-installation script.

### Local configuration

Create `.env` from `.env.example` and enter the actual project values locally:

```dotenv
SUPABASE_URL=https://<project-reference>.supabase.co
SUPABASE_SECRET_KEY=<server-key-configured-locally>
```

Use `.dev.vars` for Wrangler. The Node diagnostic reads `.env`; those two local configurations must refer to the intended project.

```powershell
git clone https://github.com/Mo-prt/CompusConnect.git
cd CompusConnect
npm.cmd ci
Copy-Item .env.example .env
# Edit .env with the project's own server configuration.
Copy-Item .env .dev.vars
npm.cmd run check:supabase
npm.cmd test
npm.cmd run build
```

After a successful build:

```powershell
npx.cmd wrangler@4 dev dist/server/index.js --port 8787
```

Open `http://127.0.0.1:8787`. On Linux/macOS, use `npm`, `npx`, and `cp`. Running commands from the folder containing `package.json` and `package-lock.json` avoids the earlier installation-path problem; `.cmd` also avoids PowerShell's `npm.ps1` restriction.

## 16. Hosting and automatic updates

### Current public site

The confirmed public deployment is:

https://campusconnect-fpk-mvp1-2026.beigeraspberry3.chatgpt.site

Its runtime receives the Supabase configuration through hosting secrets. Data persists in Supabase independently of the developer's computer. For this hosting path, saving/pushing GitHub code and publishing a new Site version are separate steps.

### Vercel preparation

The repository contains `vercel.json`, the Node.js Web Handler, routing restoration, and adapter tests. It is prepared to import the original GitHub repository into Vercel and use `main` as the production branch.

**A Vercel public URL and active automatic deployment have not been confirmed.** Access to the hosting account, repository import/linking, runtime secrets, and a successful provider deployment are still required. Configuration files alone do not activate a hosted project.

After a proper Git integration, pushes can trigger Vercel deployments. Confirm provider request-size/execution limits against uploads and SSE before accepting the Vercel setup. Add the final domain's Auth callback URLs in Supabase and test account/recovery flows there.

See [VERCEL.md](https://github.com/Mo-prt/CompusConnect/blob/main/docs/VERCEL.md) for the setup and verification procedure.

## 17. Acceptance criteria and verification evidence

| Requirement | What must be demonstrated |
| --- | --- |
| F01 | Valid registration/login, authorized role navigation, persisted profile/program changes, and academic data restricted to the current stored program. |
| F02 | Correct department/module data, current weekly planning, visible changes, and a PDF matching the displayed selection. |
| F03 | Complete organizer workflow, one-click registration/withdrawal, protected participants, and capacity integrity under concurrent attempts. |
| F04 | A permitted teacher publishes material; an eligible student downloads it; a complaint follows its permitted status/message workflow. |
| F05 | Published news is visible to visitors; a lost/found declaration can be searched and marked returned/closed. |
| F06 | A resource is found using agreed search criteria, shared with the intended audience, and used in a cross-program project. |
| F07 | The final service meets the 50-question, source, relevance, latency, feedback, and recommendation criteria. |
| F08 | Real campus places can be found visually and a Marketplace listing/request can be completed without duplicate acceptance. |

The latest local verification of the reviewed baseline passed **122 automated tests**. The GitHub Actions workflow is configured to install, test, and build on Ubuntu and Windows. Tests cover SQL functions through PGlite and simulate Auth/PostgREST/Storage and parts of the DOM.

Additional checks have exercised the compiled Worker engine for PDFs, program isolation, SSE changes, and revocation. The Vercel adapter has also been exercised under Node.js with a simulated recovery provider. These checks are not a substitute for a real Vercel deployment, real SMTP delivery, complete browser/device testing, load tests, or professor acceptance.

## 18. Remaining work and delivery roadmap

### Finish and formally accept MVP1

- Populate and verify real department, program, semester, module, classroom, and current-timetable data.
- Confirm staff account activation and assignments.
- Test account confirmation, password recovery, and profile changes with real test accounts.
- Run the event-capacity and cross-user authorization acceptance scenarios.
- Record results, known issues, and approval rather than inferring acceptance from screen availability.

### Complete MVP2 acceptance

- Verify required service tables, functions, file permissions, and storage configuration.
- Populate usable announcements, course materials, library resources, and campus news.
- Validate complaint routing/statuses, lost/found returns, and project membership/sharing.
- Verify the expected multi-criteria library-search behavior with representative records.

### Finish MVP3 integrations and evaluation

- Connect the final AI service and validate source fidelity and privacy filtering.
- Run and record the 50-question benchmark and required relevance/latency measures.
- Evaluate the final recommendation behavior and personalization inputs.
- Complete and validate campus locations/layout and event-location information.
- Accept Marketplace concurrency, requester/owner actions, and closure/history scenarios.

### Complete operations and project deliverables

- Finish Vercel account connection/import if that remains the chosen deployment target.
- Validate production redirects, secrets, quotas, logging, and upload/stream limits.
- Define backups, restoration, and data-retention procedures with the institution.
- Maintain the backlog, six-sprint tracking, meeting records, Gantt planning, test log, technical documentation, user guide, synthesis report, and final demonstration required by the specification.

| Original milestone | Planned date in the specification |
| --- | --- |
| MVP1 | 23 November 2026 |
| MVP2 | 21 December 2026 |
| MVP3 | 12 January 2027 |
| Final presentation | 19 January 2027 |

These dates describe the original plan, not evidence that each milestone has been formally accepted.

## 19. Scope boundaries and recorded project decisions

The following current decisions supplement the original specification:

- Registration asks for the filière; login retrieves it from the stored profile.
- Students can save a new active filière from **Mon profil**, including a first assignment after account creation.
- Public visitors can read faculty information, published news/images, and events.
- Password recovery, dark/light mode, formatted-text editing, generated PDFs, and the compact event form support the requested experience.
- Privileged accounts are provisioned by the institution rather than self-approved through a role-request screen.
- The FPK photograph and academic identity replace the mining imagery and slogans from earlier mockups.
- The current architecture uses Supabase and JavaScript; the old D1 persistence architecture has been removed.

The application does not provide paid event ticketing, banking payments, delivery logistics, live video conferencing, automatic exam correction, or external GPS routing. It also does not expose the earlier mockup's Google-login option, role-request approval interface, or notification center. Admissions/careers/marketing pages are not part of this academic portal's agreed scope.

## 20. Reference documents

- **Original requirements:** *Cahier des Charges — CampusConnect FPK*, academic year 2026–2027; particularly sections 3–10 and 15.
- **Backend responsibilities:** *CampusConnect — Mission Mohammed Maadani, Backend Developer*.
- [Detailed API contracts](https://github.com/Mo-prt/CompusConnect/blob/main/docs/API.md).
- [Supabase schema adaptation and diagnostics](https://github.com/Mo-prt/CompusConnect/blob/main/docs/SUPABASE.md).
- [Teacher/organizer provisioning and workspaces](https://github.com/Mo-prt/CompusConnect/blob/main/docs/ESPACES_PERSONNELS.md).
- [Password-recovery configuration](https://github.com/Mo-prt/CompusConnect/blob/main/docs/RECUPERATION_MOT_DE_PASSE.md).
- [Screen/specification mapping and design](https://github.com/Mo-prt/CompusConnect/blob/main/docs/DESIGN_ET_FONCTIONNALITES.md).
- [MVP1 technical report](https://github.com/Mo-prt/CompusConnect/blob/main/docs/TECHNIQUE_MVP1.md).
- [Presentation and technical justifications](https://github.com/Mo-prt/CompusConnect/blob/main/docs/PRESENTATION_TRAVAIL_MVP1.md).
- [Vercel deployment preparation](https://github.com/Mo-prt/CompusConnect/blob/main/docs/VERCEL.md).

Earlier reports describe their dated code snapshots. This overview includes the subsequent 2 December student-profile changes and Vercel preparation. Update it whenever requirements, permissions, deployment state, or service integrations change.
