# Lucknow College Finder — API Contract

> **Status:** `v1.4 — Final Backend Review Complete (Ready for Frontend Integration)`
> **Owner:** Backend Developer
> **Reviewer:** Frontend Developer
> **Source of Truth Rule:** Neither developer may independently change endpoint paths, methods, payloads, status codes, or response envelopes without updating this document and notifying the other developer.

Sections marked **`[IMPLEMENTED]`** match the current backend code in `backend/src/`. Items marked **`[PROPOSED]`** are still pending frontend review before implementation.

---

## 1. API Base URL & Conventions

| Environment | Base URL |
| :--- | :--- |
| Local development | `http://localhost:5000/api/v1` |
| Production | `https://<api-domain>/api/v1` *(configured via environment variable)* |

### General Conventions
- **Content type:** `application/json` (UTF-8) for all request and response bodies.
- **JSON key casing:** `camelCase` everywhere.
- **URL paths:** lowercase, plural, kebab-case resource names (`programs` matches the `programs` MongoDB collection).
- **IDs:** MongoDB ObjectId strings (24-character hex), e.g. `"67653f12a8c4e1b0d92a1101"`.
- **Slugs:** Unique, URL-safe lowercase hyphenated strings for public pages, e.g. `"university-of-lucknow"`.
- **Dates & timestamps:** ISO 8601 UTC strings, e.g. `"2026-12-20T07:00:00.000Z"`.
- **Academic years:** `"YYYY-YY"` string format, e.g. `"2026-27"`.
- **Roles (v1):** Only `student` and `admin`. No faculty or college-owner roles in v1.
- **Institution separation:** Universities and affiliated colleges are separate records. A college may have `university: null` (independent/standalone).
- **Public visibility rule:** All public endpoints strictly exclude draft and inactive records (`status: "published"` for colleges/universities/programs; `isActive: true` for courses). Related parents are also filtered (e.g., an unpublished university is returned as `university: null` on a college; programs belonging to draft/inactive colleges or inactive courses are excluded).
- **No fabricated data:** Unknown values are returned as `null` or `[]` alongside explicit `verificationStatus` (`"verified"` | `"unverified"` | `"unavailable"`), `verifiedAt`, and `source` reference summary.

### Standard Success Envelope
Matches `backend/src/utils/apiResponse.js`:

```json
{
  "success": true,
  "message": "Human-readable message",
  "data": {}
}
```

Paginated list endpoints include a top-level `meta` object (see [Section 4](#4-pagination-response-structure)).

---

## 2. Error Response Structure

Matches `backend/src/middleware/error.middleware.js`:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed.",
    "details": [
      {
        "field": "email",
        "message": "Please provide a valid email address."
      }
    ]
  }
}
```

- `details` is optional and returned for validation errors.
- `stack` is never returned in production (only for unexpected `500` errors during `development`).

### Standard Error Codes

| HTTP Status | `error.code` | When Returned |
| :---: | :--- | :--- |
| `400` | `INVALID_JSON` | Malformed JSON body |
| `400` | `INVALID_ID` | Invalid ObjectId format in path param or cast failure |
| `400` | `VALIDATION_ERROR` | Body/query/params failed Zod or Mongoose validation |
| `400` | `COMPARISON_LIMIT_EXCEEDED` | Comparing more than 4 colleges *(planned)* |
| `401` | `UNAUTHORIZED` | Missing or invalid authentication cookie/token |
| `401` | `TOKEN_EXPIRED` | JWT session expired; auth cookies are cleared |
| `401` | `INVALID_CREDENTIALS` | Wrong email or password on login |
| `403` | `FORBIDDEN` | Authenticated user lacks required role or ownership |
| `403` | `ACCOUNT_INACTIVE` | User account has been deactivated |
| `403` | `CSRF_TOKEN_INVALID` | Missing or mismatched `X-CSRF-Token` header on state-changing cookie-authenticated request |
| `403` | `CSRF_ORIGIN_INVALID` | Request `Origin` header is not allowed |
| `403` | `CORS_NOT_ALLOWED` | Request origin is not in `CORS_ORIGIN` allowlist |
| `404` | `NOT_FOUND` | Route or resource not found (or unpublished/inactive on public routes) |
| `409` | `DUPLICATE_RESOURCE` | Unique constraint violation (e.g., duplicate email, slug, shortlist entry) |
| `409` | `CONFLICT` | State conflict or attempted deletion of a referenced record |
| `413` | `PAYLOAD_TOO_LARGE` | Request body exceeds `1mb` JSON/URL-encoded limit |
| `429` | `RATE_LIMITED` | Too many requests (baseline `/api/v1` limiter or stricter auth limiter on `/auth/login` & `/auth/register`) |
| `500` | `AUTH_CONFIG_ERROR` | Server missing `JWT_SECRET` |
| `500` | `INTERNAL_SERVER_ERROR` | Unexpected server error |

---

## 3. Authentication & Authorisation **`[IMPLEMENTED]`**

### Cookie-Based JWT + CSRF Protection
- JWT (`HS256`, issuer & audience verified, configurable `JWT_EXPIRES_IN` defaulting to `7d`) is stored strictly in an **`HttpOnly` cookie** (`lcf_auth` by default, path `/api/v1`, configurable `SameSite` and `Secure`). JWT is **never** returned in JSON response bodies.
- **CSRF protection (Double-Submit Cookie + Origin check):**
  - On `POST /auth/register`, `POST /auth/login`, and `GET /auth/me`, the server sets a readable cookie `lcf_csrf` and also returns `csrfToken` in `data`.
  - Frontend Axios must enable **`withCredentials: true`**.
  - On every authenticated state-changing request (`POST`, `PUT`, `PATCH`, `DELETE`), frontend must send the header **`X-CSRF-Token: <csrfToken>`** matching the `lcf_csrf` cookie.
- **Password hashing:** `bcryptjs` with configurable rounds (`BCRYPT_SALT_ROUNDS`, default `12`). Passwords are never returned.
- **Roles:** Only `student` and `admin`. Public registration always creates `student` and ignores any `role` field. Admin accounts are provisioned solely through `npm run bootstrap:admin` using environment variables.

### Access Matrix

| Access Level | Auth Required | Role | Scope |
| :--- | :---: | :--- | :--- |
| Public visitor | No | — | Health check, published/active discovery APIs, stateless comparison preview |
| Student | Yes | `student` | All public access + own profile, shortlist, saved comparisons |
| Admin | Yes | `admin` | All admin CRUD, status management, moderation, enquiries, sources, audit logs |

---

## 4. Pagination Response Structure **`[IMPLEMENTED]`**

| Query Param | Type | Default | Constraints |
| :--- | :--- | :---: | :--- |
| `page` | integer | `1` | `>= 1` |
| `limit` | integer | `12` (`20` for `/courses`) | `1` to `50` |
| `sortBy` | string | endpoint-specific | Allowlisted values only |
| `sortOrder` | string | `asc` (`desc` for `/admissions`) | `asc` or `desc` |

```json
{
  "success": true,
  "message": "Colleges fetched successfully.",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 12,
    "total": 48,
    "totalPages": 4,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

---

## 5. System Endpoint **`[IMPLEMENTED]`**

### 5.1 Health Check
- **Method & URL:** `GET /health`
- **Auth / Role:** None (Public)
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "API is healthy.",
    "data": {
      "status": "ok",
      "service": "lucknow-college-finder-api",
      "environment": "development",
      "uptimeSeconds": 12.45,
      "timestamp": "2026-12-20T07:00:00.000Z",
      "database": {
        "status": "connected"
      }
    }
  }
  ```
- **Errors:** `500 INTERNAL_SERVER_ERROR`

---

## 6. Authentication & Profile Endpoints **`[IMPLEMENTED]`**

User DTO returned by all auth endpoints:
```json
{
  "id": "67653f12a8c4e1b0d92a0001",
  "name": "Aarav Verma",
  "email": "aarav.verma@example.com",
  "phone": "9876543210",
  "role": "student",
  "isActive": true,
  "lastLoginAt": "2026-12-20T08:00:00.000Z",
  "createdAt": "2026-12-20T08:00:00.000Z",
  "updatedAt": "2026-12-20T08:00:00.000Z"
}
```

### 6.1 Register Student
- **Method & URL:** `POST /auth/register`
- **Auth / Role:** None (Public — always assigns `role: "student"`)
- **Body:** `{ "name": "string (2-100)", "email": "valid email", "password": "string (min 8, upper, lower, digit)", "phone": "optional string|null (max 20)" }`
- **Success (`201`):** Sets `lcf_auth` (HttpOnly) & `lcf_csrf` cookies; returns `{ success: true, message: "Registration successful.", data: { user, csrfToken } }`.
- **Errors:** `400 INVALID_JSON`, `400 VALIDATION_ERROR`, `409 DUPLICATE_RESOURCE`, `500 INTERNAL_SERVER_ERROR`

### 6.2 Login (Student & Admin)
- **Method & URL:** `POST /auth/login`
- **Auth / Role:** None (Public)
- **Body:** `{ "email": "valid email", "password": "string (required)" }`
- **Success (`200`):** Sets `lcf_auth` (HttpOnly) & `lcf_csrf` cookies; returns `{ success: true, message: "Login successful.", data: { user, csrfToken } }`.
- **Errors:** `400 INVALID_JSON`, `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 ACCOUNT_INACTIVE`, `500 INTERNAL_SERVER_ERROR`

### 6.3 Logout
- **Method & URL:** `POST /auth/logout`
- **Auth / Role:** Required (`student`, `admin`) + **`X-CSRF-Token` header**
- **Success (`200`):** Clears `lcf_auth` & `lcf_csrf` cookies; returns `{ success: true, message: "Logout successful.", data: null }`.
- **Errors:** `401 UNAUTHORIZED`, `401 TOKEN_EXPIRED`, `403 CSRF_TOKEN_INVALID`, `403 CSRF_ORIGIN_INVALID`

### 6.4 Get Current User
- **Method & URL:** `GET /auth/me`
- **Auth / Role:** Required (`student`, `admin`)
- **Success (`200`):** `{ success: true, message: "Current user fetched successfully.", data: { user, csrfToken } }`.
- **Errors:** `401 UNAUTHORIZED`, `401 TOKEN_EXPIRED`, `403 ACCOUNT_INACTIVE`

### 6.5 Update Profile
- **Method & URL:** `PATCH /auth/profile`
- **Auth / Role:** Required (`student`, `admin`) + **`X-CSRF-Token` header**
- **Body:** At least one of `{ "name": "string (2-100)", "phone": "string|null (max 20)" }`. (`email`, `role`, `isActive`, `password` cannot be updated here.)
- **Success (`200`):** `{ success: true, message: "Profile updated successfully.", data: { user } }`.
- **Errors:** `400 INVALID_JSON`, `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 CSRF_TOKEN_INVALID`, `403 ACCOUNT_INACTIVE`, `404 NOT_FOUND`

---

## 7. Public College Endpoints **`[IMPLEMENTED]`**

Returns **only** colleges with `status: "published"`.

Source summary shape reused across discovery responses (`null` when unlinked):
```json
{
  "id": "67653f12a8c4e1b0d92a9901",
  "title": "Official Fee Brochure 2025-26",
  "url": "https://example.edu.in/fees.pdf",
  "sourceType": "official_brochure",
  "publisher": "Example Institute",
  "academicYear": "2025-26",
  "checkedAt": "2026-12-01T00:00:00.000Z"
}
```

### 7.1 List Colleges
- **Method & URL:** `GET /colleges`
- **Auth / Role:** None (Public)
- **Query Parameters:**
  | Param | Type | Constraints / Values | Description |
  | :--- | :--- | :--- | :--- |
  | `search` | string | max 100 | Case-insensitive search on `name` and `shortName` |
  | `institutionType` | enum | `college` \| `institute` \| `university_college` \| `autonomous_college` \| `polytechnic` \| `other` | Filter by institution type |
  | `ownership` | enum | `government` \| `private` \| `government_aided` \| `public_private_partnership` \| `other` | Filter by ownership |
  | `locality` | string | max 120 | Case-insensitive partial match on `locality` |
  | `universityId` | ObjectId | 24-hex | Filter by affiliated university |
  | `courseId` | ObjectId | 24-hex | Filter colleges offering published programs for this active course |
  | `category` | string | max 80 | Filter colleges offering published programs in this active course category (exact, case-insensitive) |
  | `sortBy` | enum | `name` \| `establishedYear` | Default: `name` |
  | `sortOrder` | enum | `asc` \| `desc` | Default: `asc` |
  | `page` | integer | `>= 1` | Default: `1` |
  | `limit` | integer | `1–50` | Default: `12` |
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "Colleges fetched successfully.",
    "data": [
      {
        "id": "67653f12a8c4e1b0d92a1101",
        "name": "Example Institute of Technology",
        "shortName": "EIT",
        "slug": "example-institute-of-technology",
        "institutionType": "institute",
        "ownership": "private",
        "locality": "Gomti Nagar",
        "district": "Lucknow",
        "state": "Uttar Pradesh",
        "establishedYear": 2005,
        "officialWebsite": "https://example.edu.in",
        "university": {
          "id": "67653f12a8c4e1b0d92a2101",
          "name": "Example State University",
          "shortName": "ESU",
          "slug": "example-state-university",
          "type": "state"
        },
        "images": [],
        "programCount": 2,
        "verificationStatus": "unverified",
        "verifiedAt": null
      }
    ],
    "meta": {
      "page": 1,
      "limit": 12,
      "total": 1,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  }
  ```
  *(Note: `university` is `null` if the college is standalone or its referenced university is not published.)*
- **Errors:** `400 VALIDATION_ERROR`, `500 INTERNAL_SERVER_ERROR`

### 7.2 Get College Details
- **Method & URL:** `GET /colleges/:slug`
- **Auth / Role:** None (Public)
- **Path Parameters:** `slug` (lowercase letters, numbers, hyphens)
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "College details fetched successfully.",
    "data": {
      "id": "67653f12a8c4e1b0d92a1101",
      "name": "Example Institute of Technology",
      "shortName": "EIT",
      "slug": "example-institute-of-technology",
      "description": null,
      "institutionType": "institute",
      "ownership": "private",
      "address": null,
      "locality": "Gomti Nagar",
      "district": "Lucknow",
      "state": "Uttar Pradesh",
      "pincode": null,
      "establishedYear": 2005,
      "officialWebsite": "https://example.edu.in",
      "contact": {
        "email": null,
        "phone": [],
        "admissionEmail": null,
        "admissionPhone": null
      },
      "facilities": [],
      "images": [],
      "university": null,
      "verificationStatus": "unverified",
      "verifiedAt": null,
      "source": null,
      "updatedAt": "2026-12-20T08:00:00.000Z",
      "programs": [],
      "fees": [],
      "placements": [],
      "admissions": []
    }
  }
  ```
  - `programs`: Published programs linked to active courses (each includes `id`, `degree`, `specialization`, `duration`, `studyMode`, `seats`, `eligibility`, `entranceExams`, `course`, `verificationStatus`, `verifiedAt`, `source`).
  - `fees`: Fee records for those published programs (`id`, `programId`, `academicYear`, `feePeriod`, `currency`, `tuitionFee`, `hostelFee`, `otherCharges`, `totalFee`, `notes`, `verificationStatus`, `verifiedAt`, `source`).
  - `placements`: Placement records for those published programs (`id`, `programId`, `academicYear`, `currency`, `averagePackage`, `medianPackage`, `highestPackage`, `placementPercentage`, `studentsPlaced`, `topRecruiters`, `notes`, `verificationStatus`, `verifiedAt`, `source`).
  - `admissions`: College-wide (`programId: null`) and published-program admissions for this college (`id`, `programId`, `academicYear`, `eligibilitySummary`, `entranceExams`, `selectionProcess`, `applicationStartDate`, `applicationEndDate`, `officialPortalUrl`, `status`, `notes`, `verificationStatus`, `verifiedAt`, `source`).
- **Errors:** `400 VALIDATION_ERROR` (invalid slug format), `404 NOT_FOUND` (missing, draft, or inactive), `500 INTERNAL_SERVER_ERROR`

---

## 8. Public University Endpoints **`[IMPLEMENTED]`**

Returns **only** universities with `status: "published"`.

### 8.1 List Universities
- **Method & URL:** `GET /universities`
- **Auth / Role:** None (Public)
- **Query Parameters:**
  | Param | Type | Constraints / Values | Description |
  | :--- | :--- | :--- | :--- |
  | `search` | string | max 100 | Search on `name` and `shortName` |
  | `type` | enum | `central` \| `state` \| `private` \| `deemed` \| `autonomous` \| `other` | Filter by university type |
  | `district` | string | max 100 | Exact case-insensitive district filter |
  | `sortBy` | enum | `name` \| `establishedYear` | Default: `name` |
  | `sortOrder` | enum | `asc` \| `desc` | Default: `asc` |
  | `page` | integer | `>= 1` | Default: `1` |
  | `limit` | integer | `1–50` | Default: `12` |
- **Success (`200`):** Paginated list of `{ id, name, shortName, slug, type, establishedYear, address, district, state, pincode, officialWebsite, affiliatedCollegeCount, verificationStatus, verifiedAt }` with `meta`. (`affiliatedCollegeCount` counts only published colleges.)
- **Errors:** `400 VALIDATION_ERROR`, `500 INTERNAL_SERVER_ERROR`

### 8.2 Get University Details
- **Method & URL:** `GET /universities/:slug`
- **Auth / Role:** None (Public)
- **Path Parameters:** `slug`
- **Success (`200`):** `{ id, name, shortName, slug, type, description, officialWebsite, recognition[], establishedYear, address, district, state, pincode, verificationStatus, verifiedAt, source, updatedAt, affiliatedCollegeCount, affiliatedColleges[] }`.
  - Each `recognition` item: `{ body, status, grade, validUntil, verifiedAt, source }`.
  - `affiliatedColleges`: Only published colleges referencing this university.
- **Errors:** `400 VALIDATION_ERROR`, `404 NOT_FOUND`, `500 INTERNAL_SERVER_ERROR`

---

## 9. Public Course Endpoints **`[IMPLEMENTED]`**

Returns **only** courses with `isActive: true`.

### 9.1 List Courses
- **Method & URL:** `GET /courses`
- **Auth / Role:** None (Public)
- **Query Parameters:**
  | Param | Type | Constraints / Values | Description |
  | :--- | :--- | :--- | :--- |
  | `search` | string | max 100 | Search on `name` and `shortName` |
  | `category` | string | max 80 | Exact case-insensitive category match |
  | `level` | enum | `certificate` \| `diploma` \| `undergraduate` \| `postgraduate` \| `doctorate` \| `integrated` | Filter by course level |
  | `sortBy` | enum | `name` \| `level` | Default: `name` |
  | `sortOrder` | enum | `asc` \| `desc` | Default: `asc` |
  | `page` | integer | `>= 1` | Default: `1` |
  | `limit` | integer | `1–50` | Default: `20` |
- **Success (`200`):** Paginated list of `{ id, name, shortName, slug, category, level, description, typicalDuration, programCount }` with `meta`. (`programCount` counts only published programs at published colleges.)
- **Errors:** `400 VALIDATION_ERROR`, `500 INTERNAL_SERVER_ERROR`

### 9.2 Get Course Details
- **Method & URL:** `GET /courses/:slug`
- **Auth / Role:** None (Public)
- **Path Parameters:** `slug`
- **Success (`200`):** `{ id, name, shortName, slug, category, level, description, typicalDuration, updatedAt, programCount, programs[] }`, where each program includes its published `college` summary.
- **Errors:** `400 VALIDATION_ERROR`, `404 NOT_FOUND`, `500 INTERNAL_SERVER_ERROR`

---

## 10. Public Programme Endpoints **`[IMPLEMENTED]`**

Returns **only** programs where the program is `published`, its `college` is `published`, and its `course` is `isActive: true`.

### 10.1 List Programs
- **Method & URL:** `GET /programs`
- **Auth / Role:** None (Public)
- **Query Parameters:**
  | Param | Type | Constraints / Values | Description |
  | :--- | :--- | :--- | :--- |
  | `search` | string | max 100 | Case-insensitive search on `degree` and `specialization` |
  | `collegeId` | ObjectId | 24-hex | Filter by college |
  | `courseId` | ObjectId | 24-hex | Filter by course |
  | `universityId` | ObjectId | 24-hex | Filter by affiliated university |
  | `category` | string | max 80 | Filter by active course category |
  | `level` | enum | `COURSE_LEVELS` | Filter by active course level |
  | `studyMode` | enum | `full_time` \| `part_time` \| `distance` \| `online` | Filter by study mode |
  | `sortBy` | enum | `degree` \| `createdAt` | Default: `degree` |
  | `sortOrder` | enum | `asc` \| `desc` | Default: `asc` |
  | `page` | integer | `>= 1` | Default: `1` |
  | `limit` | integer | `1–50` | Default: `12` |
- **Success (`200`):** Paginated list of `{ id, degree, specialization, duration, studyMode, seats, eligibility, entranceExams, college, course, verificationStatus, verifiedAt }` with `meta`.
- **Errors:** `400 VALIDATION_ERROR`, `500 INTERNAL_SERVER_ERROR`

### 10.2 Get Programme Details
- **Method & URL:** `GET /programs/:id`
- **Auth / Role:** None (Public)
- **Path Parameters:** `id` (MongoDB ObjectId)
- **Success (`200`):** Full program record including `college` (with published `university` or `null`), `course`, `source`, `fees[]`, `placements[]`, and `admissions[]` (program-specific + college-wide, tagged with `scope: "program" | "college_wide"`).
- **Errors:** `400 INVALID_ID`, `404 NOT_FOUND` (missing, unpublished program/college, or inactive course), `500 INTERNAL_SERVER_ERROR`

---

## 11. Public Admission Endpoints **`[IMPLEMENTED]`**

### 11.1 List Admissions
- **Method & URL:** `GET /admissions`
- **Auth / Role:** None (Public)
- **Visibility rule:** Includes only admissions belonging to published colleges, and either college-wide (`programId: null`) or linked to a published program.
- **Query Parameters:**
  | Param | Type | Constraints / Values | Description |
  | :--- | :--- | :--- | :--- |
  | `collegeId` | ObjectId | 24-hex | Filter by college |
  | `universityId` | ObjectId | 24-hex | Filter by affiliated university |
  | `programId` | ObjectId | 24-hex | Filter by specific published program |
  | `academicYear` | string | `YYYY-YY` | Filter by academic year (e.g. `2026-27`) |
  | `entranceExam` | string | max 80 | Case-insensitive match inside `entranceExams` |
  | `status` | enum | `upcoming` \| `open` \| `closed` \| `unavailable` | Filter by admission status |
  | `sortBy` | enum | `academicYear` \| `applicationEndDate` \| `createdAt` | Default: `academicYear` |
  | `sortOrder` | enum | `asc` \| `desc` | Default: `desc` |
  | `page` | integer | `>= 1` | Default: `1` |
  | `limit` | integer | `1–50` | Default: `12` |
- **Success (`200`):** Paginated list of `{ id, academicYear, scope, college, program, eligibilitySummary, entranceExams, selectionProcess, applicationStartDate, applicationEndDate, officialPortalUrl, status, notes, verificationStatus, verifiedAt, source }` with `meta`. (`program` is `null` when `scope === "college_wide"`.)
- **Errors:** `400 VALIDATION_ERROR`, `500 INTERNAL_SERVER_ERROR`

---

## 12. Student Shortlist Endpoints **`[IMPLEMENTED]`**

All shortlist endpoints require an authenticated **`student`** (`401 UNAUTHORIZED` if unauthenticated, `403 FORBIDDEN` for `admin`). Mutating endpoints (`POST`, `DELETE`) require the **`X-CSRF-Token`** header matching the `lcf_csrf` cookie.

### 12.1 Add College to Shortlist
- **Method & URL:** `POST /users/me/shortlist`
- **Auth / Role:** Required (`student`) + **`X-CSRF-Token` header**
- **Request Body:**
  ```json
  {
    "collegeId": "67653f12a8c4e1b0d92a1101",
    "note": "Check hostel availability before counselling."
  }
  ```
  - `collegeId`: required, 24-hex ObjectId of a published college.
  - `note`: optional, string (max 300 chars) or `null`.
- **Success (`201`):**
  ```json
  {
    "success": true,
    "message": "College added to shortlist.",
    "data": {
      "id": "67653f12a8c4e1b0d92a6101",
      "collegeId": "67653f12a8c4e1b0d92a1101",
      "isAvailable": true,
      "note": "Check hostel availability before counselling.",
      "college": {
        "id": "67653f12a8c4e1b0d92a1101",
        "name": "Example Institute of Technology",
        "shortName": "EIT",
        "slug": "example-institute-of-technology",
        "institutionType": "institute",
        "ownership": "private",
        "locality": "Gomti Nagar",
        "district": "Lucknow",
        "state": "Uttar Pradesh",
        "establishedYear": 2005,
        "officialWebsite": "https://example.edu.in",
        "images": [],
        "university": null,
        "verificationStatus": "unverified"
      },
      "createdAt": "2026-12-20T09:00:00.000Z",
      "updatedAt": "2026-12-20T09:00:00.000Z"
    }
  }
  ```
- **Errors:** `400 INVALID_JSON`, `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `403 CSRF_TOKEN_INVALID`, `404 NOT_FOUND` (college missing or unpublished), `409 DUPLICATE_RESOURCE` (already shortlisted)

### 12.2 Get My Shortlist
- **Method & URL:** `GET /users/me/shortlist`
- **Auth / Role:** Required (`student`)
- **Query Parameters:** `page` (default `1`), `limit` (default `20`, max `50`)
- **Success (`200`):** Paginated list of shortlist items (same item shape as `POST` response above) with `meta`. If a previously shortlisted college is later unpublished, `isAvailable` is `false` and `college` is `null` so the student can still remove it.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`

### 12.3 Remove College from Shortlist
- **Method & URL:** `DELETE /users/me/shortlist/:collegeId`
- **Auth / Role:** Required (`student`) + **`X-CSRF-Token` header**
- **Path Parameters:** `collegeId` (24-hex ObjectId)
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "College removed from shortlist.",
    "data": null
  }
  ```
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `403 CSRF_TOKEN_INVALID`, `404 NOT_FOUND` (not in student's shortlist)

---

## 13. Comparison Endpoints **`[IMPLEMENTED]`**

All comparison endpoints below require an authenticated **`student`** and are strictly private to the owning student (`403 FORBIDDEN` when accessing another student's comparison). Mutating endpoints (`POST`, `DELETE`) require **`X-CSRF-Token`**. Up to **4 unique published colleges** are allowed per comparison.

### 13.1 Create Saved Comparison
- **Method & URL:** `POST /comparisons`
- **Auth / Role:** Required (`student`) + **`X-CSRF-Token` header**
- **Request Body:**
  ```json
  {
    "title": "B.Tech Lucknow Options",
    "collegeIds": [
      "67653f12a8c4e1b0d92a1101",
      "67653f12a8c4e1b0d92a1102"
    ]
  }
  ```
  - `title`: optional, string (1–100 chars; defaults to `"Saved Comparison"`).
  - `collegeIds`: required, array of `1–4` unique valid ObjectIds of published colleges.
- **Success (`201`):**
  ```json
  {
    "success": true,
    "message": "Comparison saved successfully.",
    "data": {
      "id": "67653f12a8c4e1b0d92a7101",
      "title": "B.Tech Lucknow Options",
      "collegeIds": [
        "67653f12a8c4e1b0d92a1101",
        "67653f12a8c4e1b0d92a1102"
      ],
      "colleges": [
        {
          "id": "67653f12a8c4e1b0d92a1101",
          "name": "Example Institute of Technology",
          "shortName": "EIT",
          "slug": "example-institute-of-technology",
          "institutionType": "institute",
          "ownership": "private",
          "locality": "Gomti Nagar",
          "district": "Lucknow",
          "state": "Uttar Pradesh",
          "establishedYear": 2005,
          "officialWebsite": "https://example.edu.in",
          "facilities": ["Library"],
          "images": [],
          "university": null,
          "verificationStatus": "unverified",
          "verifiedAt": null,
          "programs": [],
          "fees": [],
          "placements": [],
          "admissions": []
        }
      ],
      "createdAt": "2026-12-20T09:05:00.000Z",
      "updatedAt": "2026-12-20T09:05:00.000Z"
    }
  }
  ```
  *(Each college entry includes published `programs` with active `course` info, `fees`, `placements`, and `admissions` preserving `academicYear`, `null` unknowns, `verificationStatus`, and `source` summaries. `colleges` preserves the exact order of `collegeIds`.)*
- **Errors:** `400 INVALID_JSON`, `400 VALIDATION_ERROR`, `400 COMPARISON_LIMIT_EXCEEDED` (more than 4 colleges), `401 UNAUTHORIZED`, `403 FORBIDDEN`, `403 CSRF_TOKEN_INVALID`, `404 NOT_FOUND` (one or more colleges missing or unpublished)

### 13.2 List My Saved Comparisons
- **Method & URL:** `GET /comparisons`
- **Auth / Role:** Required (`student`)
- **Query Parameters:** `page` (default `1`), `limit` (default `12`, max `50`)
- **Success (`200`):** Paginated list of saved comparison objects (same shape as `POST` response) with `meta`.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`

### 13.3 Get Saved Comparison by ID
- **Method & URL:** `GET /comparisons/:id`
- **Auth / Role:** Required (`student`, owner only)
- **Path Parameters:** `id` (24-hex ObjectId)
- **Success (`200`):** Single saved comparison object inside `data`.
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN` (not owner or not student), `404 NOT_FOUND`

### 13.4 Delete Saved Comparison
- **Method & URL:** `DELETE /comparisons/:id`
- **Auth / Role:** Required (`student`, owner only) + **`X-CSRF-Token` header**
- **Path Parameters:** `id` (24-hex ObjectId)
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "Comparison deleted successfully.",
    "data": null
  }
  ```
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `403 CSRF_TOKEN_INVALID`, `404 NOT_FOUND`

*(Note: Optional public stateless `GET /comparisons/preview` and `PATCH /comparisons/:id` remain `[PROPOSED — Not Yet Implemented]`.)*

---

## 14. Admin Management Endpoints **`[IMPLEMENTED]`**

All `/admin/*` endpoints require an authenticated **`admin`** (`401 UNAUTHORIZED` if unauthenticated, `403 FORBIDDEN` for `student`). Every mutating method (`POST`, `PATCH`, `DELETE`) also requires the **`X-CSRF-Token`** header and writes an immutable entry to `auditLogs`.

- **Pagination:** Default `limit=20`, max `100` (all list responses include `meta`).
- **Draft default:** Newly created `colleges`, `universities`, and `programs` default to `status: "draft"` so unpublished records never appear on public endpoints.
- **Safe deletion:** Referenced records (`universities`, `colleges`, `courses`, `programs`, `sources`) cannot be deleted while referenced by other collections (`409 CONFLICT` with blocking reference counts in `error.details`). Use status deactivation instead.
- **Common Errors:** `400 INVALID_JSON`, `400 INVALID_ID`, `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `403 CSRF_TOKEN_INVALID`, `404 NOT_FOUND`, `409 DUPLICATE_RESOURCE`, `409 CONFLICT`.

| Module | Base Path | Endpoints | Notes |
| :--- | :--- | :--- | :--- |
| Colleges | `/admin/colleges` | `GET`, `GET /:id`, `POST`, `PATCH /:id`, `PATCH /:id/status`, `DELETE /:id` | `status`: `draft` \| `published` \| `inactive`; delete blocked if referenced by programs/admissions/reviews/shortlists/comparisons/enquiries |
| Universities | `/admin/universities` | `GET`, `GET /:id`, `POST`, `PATCH /:id`, `PATCH /:id/status`, `DELETE /:id` | `status`: `draft` \| `published` \| `inactive`; delete blocked if referenced by colleges |
| Courses | `/admin/courses` | `GET`, `GET /:id`, `POST`, `PATCH /:id`, `PATCH /:id/status`, `DELETE /:id` | `PATCH /:id/status` expects `{ isActive: boolean }`; delete blocked if referenced by programs |
| Programmes | `/admin/programs` | `GET`, `GET /:id`, `POST`, `PATCH /:id`, `PATCH /:id/status`, `DELETE /:id` | `status`: `draft` \| `published` \| `inactive`; delete blocked if referenced by fees/placements/admissions/reviews/enquiries |
| Fees | `/admin/fees` | `GET`, `GET /:id`, `POST`, `PATCH /:id`, `DELETE /:id` | Supports `programId`, `collegeId`, `academicYear`, `feePeriod`, `verificationStatus` filters |
| Admissions | `/admin/admissions` | `GET`, `GET /:id`, `POST`, `PATCH /:id`, `DELETE /:id` | Validates `applicationEndDate >= applicationStartDate` and that `programId` belongs to `collegeId` |
| Placements | `/admin/placements` | `GET`, `GET /:id`, `POST`, `PATCH /:id`, `DELETE /:id` | Supports `programId`, `collegeId`, `academicYear`, `verificationStatus` filters |
| Reviews | `/admin/reviews` | `GET`, `GET /:id`, `PATCH /:id/moderate`, `DELETE /:id` | `moderate` body: `{ status: "approved" \| "rejected" \| "pending", moderationNote? }` |
| Enquiries | `/admin/enquiries` | `GET`, `GET /:id`, `PATCH /:id` | Body: `{ status?, adminNote?, assignedTo? }`; auto-manages `resolvedAt` |
| Sources | `/admin/sources` | `GET`, `GET /:id`, `POST`, `PATCH /:id`, `DELETE /:id` | Sets `addedBy` automatically; delete blocked if referenced by institutions/programs/fees/admissions/placements |
| Audit Logs | `/admin/audit-logs` | `GET`, `GET /:id` *(read-only)* | Filters: `actorId`, `action`, `entityType`, `entityId`, `from`, `to` |

---

## 15. Frontend Integration Checklist

1. Configure Axios with `baseURL: "http://localhost:5000/api/v1"` (or `VITE_API_BASE_URL`) and **`withCredentials: true`**.
2. Store the returned `csrfToken` (from `/auth/register`, `/auth/login`, or `/auth/me`) in memory (or read the `lcf_csrf` cookie on same-site deploys) and attach **`X-CSRF-Token: <csrfToken>`** on every authenticated `POST`, `PUT`, `PATCH`, or `DELETE` request.
3. Ensure `CORS_ORIGIN` in `backend/.env` matches the frontend dev server origin (e.g. `http://localhost:5173`).
4. Respect `verificationStatus` (`verified` | `unverified` | `unavailable`) and `null` values in UI components—never display placeholder zeroes as real fees or placements.
5. Handle `401` (`UNAUTHORIZED` / `TOKEN_EXPIRED`) by clearing client user state, `403` (`FORBIDDEN` / `CSRF_TOKEN_INVALID`), and `429` (`RATE_LIMITED`).

## 16. Remaining Open Decisions

1. **Reviews & Enquiries public/student submission endpoints** (`POST /enquiries`, `GET/POST /colleges/:slug/reviews`).
2. **Comparison minimum colleges** for saved comparisons (`1–4` vs. `2–4`).
3. **Stateless guest comparison endpoint** (`GET /comparisons/preview?colleges=...`) if frontend wants backend-assisted guest compare instead of calling `GET /colleges/:slug`.
4. **Student vs. Guest localStorage merge** flow on login for comparisons.

---

## Change Log

| Version | Date | Author | Summary |
| :--- | :--- | :--- | :--- |
| `1.0-draft` | `2026-12-20` | Backend Developer | Initial draft API contract |
| `1.1` | `2026-12-20` | Backend Developer | Synced Auth (HttpOnly cookies + CSRF, `name` field) and implemented Public Discovery APIs (`colleges`, `universities`, `courses`, `programs`, `admissions`) with exact model fields and query params |
| `1.2` | `2026-12-20` | Backend Developer | Implemented Student Shortlist (`/users/me/shortlist`) and Saved Comparison (`/comparisons`) endpoints with full request/response examples |
| `1.3` | `2026-12-20` | Backend Developer | Implemented all 11 Admin Management APIs (`/admin/*`) with CSRF, RBAC, safe-delete reference checks, and immutable AuditLog recording |
| `1.4` | `2026-12-20` | Backend Developer | Added rate limiting (`429 RATE_LIMITED`), `413 PAYLOAD_TOO_LARGE`, CORS trailing-slash normalization, and frontend integration checklist |
