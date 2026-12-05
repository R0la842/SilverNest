# SilverNest

## Project Description

SilverNest is a web application designed to connect seniors and family caregivers with local volunteers who provide non-medical assistance. The platform aims to support seniors in their daily activities by allowing them to request help with tasks such as grocery shopping, pharmacy pickups, light household chores, and accompanied walks. Family caregivers can monitor assistance requests, while volunteers can browse and accept available tasks.

## Technologies and Frameworks

- React.js – Front-end development
- Vite – Development and build tool
- JavaScript – Application functionality
- HTML and CSS – Page structure and styling
- React Router – Navigation between pages
- Node.js and npm – Development environment and package management
- Express.js – Back-end web framework and REST API
- MongoDB Atlas and Mongoose – Database and data models
- JSON Web Tokens (jsonwebtoken) and bcryptjs – Login tokens and password hashing
- Multer – Private upload of volunteer verification documents
- Resend – Activation emails (optional in development)

## Setup and Installation

### Prerequisites

Make sure Node.js and npm are installed. A MongoDB database is also needed (the team uses MongoDB Atlas).

### Front-End Installation Steps

1. Clone the repository: git clone https://github.com/R0la842/SilverNest.git

2. Navigate to the project directory: cd SilverNest

3. Install dependencies: npm install

4. Start the development server: npm run dev

5. Open the local URL displayed in the terminal (http://localhost:5173) to access the application.

### Back-End Setup and Running

1. Open a second terminal and go to the server folder: cd server

2. Install dependencies: npm install

3. Create your environment file by copying the example, then fill in the values described under Additional Configuration: copy .env.example .env

4. Start the API server: `npm run dev`

5. The terminal should print `MongoDB connected` and `Server running on http://localhost:5000`. Check it at http://localhost:5000/api/health.

6. Optional, to create test data (run inside `server`): 

npm run seed:demo

npm run seed:admin

The front end (port 5173) and the API (port 5000) must both be running.

## Usage Instructions

### Landing Page

Users can explore the platform, learn how SilverNest works, and navigate to different sections.

### Registration and Login

Users register by selecting their role (Senior, Family Caregiver or Volunteer) and completing the required information. Registration is validated on the form and again on the server. Public registration can never create an admin account.

After registering, an activation link is sent by email. If no Resend API key is configured, the link is printed in the API server terminal instead (development only). Opening the link verifies the email. Users can then log in, and the server rejects unverified, blocked and deactivated accounts. Expired links can be re-requested with the resend option.

Signed-in users can view and update their profile and change their password from Settings. Private pages (`/senior`, `/caregiver`, `/volunteer`) require a signed-in user with the right role, and unknown addresses show a not-found page.

### Demo Accounts

These are synthetic, test-only accounts created by `npm run seed:demo`. All use the password `DemoPass123`.

| Role | Email |
|------|-------|
| Senior | senior.demo@silvernest.test |
| Family Caregiver | caregiver.demo@silvernest.test |
| Approved volunteer | volunteer.approved.demo@silvernest.test |
| Pending volunteer | volunteer.pending.demo@silvernest.test |

The first admin account is created with `npm run seed:admin`, which asks for the credentials in the terminal. No admin credentials are stored in the repository.

### Services

Users can browse available assistance services, search for specific services, filter by category, and view individual service details.

### Volunteer Registration

Volunteers provide their information and upload a verification document (PDF, JPG or PNG, up to 5 MB). The document is stored privately on the server and is never exposed through a public link. After verifying their email, volunteers see a page saying their application is waiting for admin approval. Email verification does not change the approval status.

### Dashboard

The application includes role-based dashboard interfaces for managing and monitoring relevant activities.

### Admin Demo

Start the application using the steps above. From the landing page, click **Admin Demo** to open the admin dashboard.

You can also go directly to `/admin` after the local address shown in the terminal, for example: `http://localhost:5173/admin`.

Use the admin navigation menu to view user accounts, volunteers, requests, reported issues, statistics, and settings.

### Additional Pages

Users can access About, Contact, Safety, Privacy Policy, and Terms of Service pages through the footer.

### Senior and Caregiver Features

Seniors can view their dashboard, create, edit, or cancel assistance requests, complete a daily wellness check-in, and review request activity and status. They can also view notifications, message their linked caregiver, and manage their profile and settings.

Family caregivers can view a linked senior’s requests and wellness check-in, create assistance requests, and link or manage a senior from the Profile page. They can review volunteers who offer help and approve or reject them, view notifications, message the senior, and manage caregiver profile and settings.

### Volunteer Features

Volunteers can view their workspace dashboard with active tasks, approved service hours, and safety alerts. They can browse and filter available non-medical requests, claim tasks with schedule conflict checks, manage assigned and in-progress tasks through completion with notes and proof upload, track approved service hours and senior feedback, view notifications, and edit their profile information.

## Additional Configuration

The API reads its settings from `server/.env`, which is never committed to GitHub. Copy `server/.env.example` to `server/.env` and fill in the values:

| Name | Purpose |
|------|---------|
| `PORT` | API port (default 5000) |
| `MONGODB_URI` | MongoDB Atlas connection string. Use the database name `silvernest` |
| `CLIENT_URL` | Website address allowed by CORS (`http://localhost:5173`) |
| `JWT_SECRET` | Secret used to sign login tokens. Everyone sharing the database must use the same value |
| `JWT_EXPIRES_IN` | Token lifetime (default `7d`) |
| `RESEND_API_KEY` | Resend API key for emails. Optional: if empty, links are printed in the API terminal |
| `EMAIL_FROM` | Verified sender address for Resend |
| `APP_BASE_URL` | Website address used in email links (`http://localhost:5173`) |

Never commit `.env`, API keys or connection strings. Share them only by private message.

## API Documentation

All routes start with `/api`. Errors use the shape `{ "message": "...", "errors": [] }`. Status codes: 400 invalid input, 401 not signed in, 403 not permitted, 404 not found, 409 duplicate, 500 server error. Protected routes need the header `Authorization: Bearer <token>`.

To protect a route: `router.get('/x', authenticate, requireRole('admin'), handler)`, with both functions from `server/src/middleware/auth.js`. After `authenticate`, `req.user` is the signed-in user.

### Authentication and Profile Routes

| Method | Route | Auth | Purpose |
|--------|-------|------|---------|
| GET | /api/health | none | Check the server is running |
| POST | /api/auth/register | none | Register a senior, caregiver or volunteer. Volunteers send a `document` file as multipart form data |
| GET | /api/auth/activate/:token | none | Verify email (works once, expires in 24 hours) |
| POST | /api/auth/resend-activation | none | Send a new activation link |
| POST | /api/auth/login | none | Log in and receive a token |
| GET | /api/auth/me | token | Current identity and role |
| GET | /api/users/me | token | View profile |
| PATCH | /api/users/me | token | Update `fullName`, `phone`, `generalArea`, `emergencyContact`, `preferences` |
| PATCH | /api/users/me/password | token | Change password |
| PATCH | /api/users/me/email | token | Request an email change (needs `newEmail` and `currentPassword`) |
| GET | /api/auth/confirm-email/:token | none | Confirm a requested email change |
| GET | /api/auth/admin-check | admin token | Route-guard example |

### Task Request Routes, Search and Filtering

All task routes require `Authorization: Bearer <token>` and are available to seniors and caregivers. Caregivers can access tasks for seniors with whom they have an active caregiver link.

| Method | Route | Purpose |
|--------|-------|---------|
| GET | `/api/tasks/mine` | List the signed-in user's tasks; supports the filters below |
| POST | `/api/tasks` | Create a task request |
| GET | `/api/tasks/:id` | Get task details |
| PATCH | `/api/tasks/:id` | Edit an open task |
| PATCH | `/api/tasks/:id/cancel` | Cancel an open or volunteer-requested task |
| PATCH | `/api/tasks/:id/approve-volunteer` | Approve the volunteer who requested the task |
| PATCH | `/api/tasks/:id/decline-volunteer` | Decline the volunteer request |

The task list accepts these optional query parameters:

| Parameter | Example | Description |
|-----------|---------|-------------|
| `search` | `?search=grocery` | Searches task descriptions, general areas, and category names or slugs (up to 50 characters) |
| `status` | `?status=Open` | Filters by task status: `Open`, `Volunteer Requested`, `Assigned`, `In Progress`, `Awaiting Review`, `Completed`, or `Cancelled` |
| `category` | `?category=errands` | Filters by category ID or slug |
| `recurrence` | `?recurrence=weekly` | Filters by `none`, `daily`, `weekly`, or `monthly` |
| `startDate` | `?startDate=2026-12-01` | Includes tasks starting on or after this date (`YYYY-MM-DD`) |
| `endDate` | `?endDate=2026-12-31` | Includes tasks starting on or before this date (`YYYY-MM-DD`) |

Example task search and filters:

```text
GET /api/tasks/mine?search=grocery&status=Open&category=errands&recurrence=weekly&startDate=2026-12-01&endDate=2026-12-31
```

Create a task with `POST /api/tasks`:

```json
{
  "category": "<category-id>",
  "description": "Pick up groceries",
  "generalArea": "Oakwood",
  "location": "10 Example Street",
  "startTime": "2026-12-10T10:00:00.000Z",
  "endTime": "2026-12-10T11:00:00.000Z",
  "recurrence": "none"
}
```

For caregiver requests, add `"senior": "<linked-senior-id>"` to the same task request body. The caregiver must have an active link with that senior.

### Reported Issue Routes and Task Links

Create a report with `POST /api/issues`. The route requires a signed-in user. The request body may include `task` with the ID of an existing task; `reportedUser` is optional.

| Method | Route | Auth | Purpose |
|--------|-------|------|---------|
| POST | `/api/issues` | token | Create a reported issue; may include a task ID |
| GET | `/api/admin/issues` | admin token | List issues; supports `search`, `status`, and `priority` filters |
| GET | `/api/admin/issues/:id` | admin token | Get issue details |
| PATCH | `/api/admin/issues/:id` | admin token | Update issue status or priority |
| POST | `/api/admin/issues/:id/notes` | admin token | Add an admin note |

The issue controller verifies that a supplied task ID belongs to an existing task. Issue responses include populated task details when an issue is linked to a task.

```json
{
  "description": "The scheduled visit did not take place.",
  "reportedUser": "<user-id>",
  "task": "<task-id>"
}
```


### Example Requests and Responses

Register:

```json
POST /api/auth/register
{
  "fullName": "Test Senior",
  "email": "s@example.com",
  "phone": "0500000000",
  "password": "Test1234",
  "confirmPassword": "Test1234",
  "role": "senior",
  "acceptedTerms": true
}
```

```json
201 Created
{
  "message": "Account created. Please check your email to activate it.",
  "emailSent": true,
  "user": { "id": "...", "role": "senior", "emailVerified": false }
}
```

Login:

```json
POST /api/auth/login
{ "email": "senior.demo@silvernest.test", "password": "DemoPass123" }
```

```json
200 OK
{ "message": "Login successful", "token": "<jwt>", "user": { "id": "...", "role": "senior" } }
```

cURL example:

```
curl -X POST http://localhost:5000/api/auth/login -H "Content-Type: application/json" -d "{\"email\":\"senior.demo@silvernest.test\",\"password\":\"DemoPass123\"}"
```

Update profile:

```json
PATCH /api/users/me
{ "fullName": "New Name", "preferences": { "language": "ar" } }
```

```json
200 OK
{ "message": "Profile updated", "user": { "...": "..." } }
```

Change password:

```json
PATCH /api/users/me/password
{ "currentPassword": "...", "newPassword": "...", "confirmPassword": "..." }
```

```json
200 OK
{ "message": "Password changed" }
```

Request an email change (the account email only changes after the link is opened):

```json
PATCH /api/users/me/email
{ "newEmail": "new@example.com", "currentPassword": "..." }
```

```json
200 OK
{ "message": "Check your new email address to confirm the change." }
```

### Error Cases

| Case | Status | Message |
|------|--------|---------|
| Role `admin` at signup | 400 | Role must be senior, caregiver or volunteer |
| Weak password, bad email, terms not accepted | 400 | Field errors in `errors` |
| Volunteer without a document | 400 | Volunteers must upload a verification document |
| Wrong file type or over 5 MB | 400 | Only PDF, JPG or PNG files are accepted / File must be 5 MB or smaller |
| Duplicate email | 409 | Email is already registered |
| Wrong email or password | 401 | Invalid email or password |
| Unverified account | 403 | Please verify your email first |
| Blocked or deactivated account | 403 | Account is blocked / Account is deactivated |
| No or invalid token | 401 | Authentication required / Invalid or expired token |
| Wrong role | 403 | You do not have permission to do this |
| Changing role, email, status or verification through `PATCH /users/me` | 400 | This field cannot be changed here |
| Wrong current password | 400 | Current password is incorrect |
| Used or expired activation or email-change link | 400 | Link is invalid or expired |
| Unknown API route | 404 | Route not found |


## Known Limitations

- Real activation emails need a Resend API key and a verified sender domain. Without them, links are printed in the API terminal.
- Email change is available through the API only. The profile screen keeps the email read-only, and the confirm step was not fully tested end to end.
- The Notifications, Accessibility and Availability settings tabs are saved in the browser only.
- Verification documents are stored in MongoDB (a separate collection), so every server using the shared database can read them. Only admins can retrieve them, and there is no public link.


## Project Status

Milestone 5 – Back-End Implementation
The application now has an Express.js and MongoDB back end. The authentication and profile APIs are connected to the front end. 

## AI Usage

AI assistance used during these milestones is documented in the [AI_USAGE.md](./AI_USAGE.MD) file, including a Phase 5 – Back-End section.