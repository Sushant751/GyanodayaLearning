# SkillSpark — Learning & Certification Platform

A modern, Udemy-inspired **Learning & Certification Platform** built with **React (JavaScript)**, **ASP.NET Core 9 Web API**, **SQL Server**, **Dapper ORM** (pure parameterized SQL — no Entity Framework / LINQ-to-SQL / raw ADO.NET boilerplate), and **HTTP 206 Range-Streamed Video Storage**.

---

## Tech Stack
- **Frontend**: React (JavaScript) + Vite, React Router, Axios, Lucide Icons, `canvas-confetti`
- **Backend**: ASP.NET Core 9 Web API, JWT Bearer Auth, BCrypt Password Hashing, Swagger
- **Database & ORM**: SQL Server (`(localdb)\MSSQLLocalDB` by default) + **Dapper** micro-ORM
- **Video Storage**: Pluggable `IVideoStorageService` with `LocalVideoStorageService` (disk storage + HTTP 206 Partial Content Range streaming)

---

## Video Storage Strategy (Why Not Store Videos in SQL Server?)
Storing large MP4/WebM study videos as `VARBINARY(MAX)` inside SQL Server bloats database backups, consumes RAM buffer pools, and degrades query latency.

Instead, SkillSpark uses a **clean hybrid metadata + file/object storage pattern**:
1. **SQL Server (via Dapper)** stores lightweight video metadata (`VideoStorageType`, `VideoFileName`, `VideoUrl`, `DurationSeconds`).
2. **`LocalVideoStorageService`** stores uploaded study videos (`.mp4`, `.webm`, `.mov`, `.m4v`, up to 500 MB) in `backend/SkillSpark.Api/App_Data/Videos/` and streams them via `GET /api/videos/stream/{fileName}` with **`enableRangeProcessing: true`** (HTTP 206 Partial Content) so learners can scrub/seek instantly in the HTML5 video player.
3. **Production Cloud Scaling**: Because controllers depend only on `IVideoStorageService`, you can swap `LocalVideoStorageService` for **Azure Blob Storage**, **AWS S3 + CloudFront**, or **Cloudflare R2 / Bunny Stream** in one DI registration line without touching any controller or Dapper repository.

---

## Quick Start

### 1. Start the .NET Core API (Auto-creates & seeds `SkillSparkDb`)
```powershell
cd backend\SkillSpark.Api
dotnet run
```
- API runs at `http://localhost:5150`
- Swagger UI at `http://localhost:5150/swagger`
- SQL schema is also available in `database/schema.sql`

### 2. Start the React JS Frontend
```powershell
cd frontend
npm run dev
```
- Frontend runs at `http://localhost:5173`

### 3. Pre-Seeded Demo Accounts
| Role | Email | Password |
| :--- | :--- | :--- |
| **Student** | `student@skillspark.dev` | `Student123!` |
| **Instructor** | `instructor@skillspark.dev` | `Instructor123!` |
