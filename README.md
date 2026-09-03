# EduPlatform - AI-Powered Learning Management System

A multi-tenant, AI-powered LMS where schools register, teachers upload syllabus content, students chat with a syllabus-bound AI tutor (EduBot), get auto-generated notes/quizzes, and track progress.

## Tech Stack

### Backend
- **Framework**: FastAPI (Python 3.11+)
- **Database**: PostgreSQL (Neon serverless)
- **Vector Store**: ChromaDB Cloud
- **AI**: OpenAI Agents SDK, GPT-4o-mini
- **Auth**: JWT with rotating refresh tokens (httpOnly cookies)
- **File Processing**: PyMuPDF, python-docx, pytesseract
- **Storage**: Abstracted layer (local/S3-compatible)

### Frontend
- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **State**: Zustand
- **HTTP**: Axios

## Project Structure

```
edu-lms-system/
├── backend/
│   ├── app/
│   │   ├── agents/          # AI Tutor agent & tools
│   │   ├── models/          # SQLAlchemy models
│   │   ├── routers/         # API endpoints
│   │   ├── tools/           # PDF/DOCX/OCR extractors, quiz/summary generators
│   │   ├── vector/          # ChromaDB integration
│   │   ├── storage/         # File storage abstraction
│   │   ├── utils/           # Auth helpers, types
│   │   ├── config.py        # Environment configuration
│   │   ├── database.py      # Database connection
│   │   └── main.py          # FastAPI app
│   ├── alembic/             # Database migrations
│   ├── requirements.txt
│   └── .env
└── frontend/
    ├── src/
    │   ├── app/             # Next.js pages
    │   ├── lib/             # API client, auth store, types
    │   └── middleware.ts    # Route protection
    └── package.json
```

## Setup Instructions

### Backend

1. **Install dependencies**:
```bash
cd backend
pip install -r requirements.txt
```

2. **Configure environment**:
```bash
cp .env.example .env
# Edit .env with your credentials
```

3. **Run database migrations**:
```bash
alembic revision --autogenerate -m "Initial migration"
alembic upgrade head
```

4. **Start the server**:
```bash
uvicorn app.main:app --reload
```

### Frontend

1. **Install dependencies**:
```bash
cd frontend
npm install
```

2. **Configure environment**:
```bash
# .env.local is already configured
NEXT_PUBLIC_API_URL=http://localhost:8000/api
```

3. **Start the dev server**:
```bash
npm run dev
```

## Key Features

### 1. Multi-Tenant Architecture
- Schools self-register with unique codes
- Teachers register using school code
- Students added by teachers/admins

### 2. Secure Authentication
- Short-lived access tokens (30 min)
- Rotating refresh tokens in httpOnly cookies (30 days)
- Token reuse detection (theft protection)
- Forced password change on first login for students

### 3. Content Pipeline
- Upload PDF/DOCX/images
- Background text extraction (PyMuPDF, python-docx, Tesseract OCR)
- Vector indexing with ChromaDB
- Auto-generated quizzes and summaries (GPT-4o-mini)
- Processing status tracking

### 4. AI Tutor (EduBot)
- Strictly syllabus-bound (refuses general knowledge questions)
- 7 specialized tools:
  - `search_syllabus_tool` - Vector search in uploaded content
  - `check_topic_in_syllabus_tool` - Verify topic coverage
  - `get_available_subjects_tool` - List student's subjects
  - `get_session_memory_tool` - Track conversation context
  - `save_session_memory_tool` - Save progress
  - `get_quiz_tool` - Retrieve practice quizzes
  - `get_summary_tool` - Get study summaries

### 5. Analytics & Progress Tracking
- Teacher dashboard with class/student/content stats
- Student progress tracking (quiz scores, weak topics, topics covered)
- Per-subject performance analytics

## Environment Variables

### Required
```env
DATABASE_URL=postgresql://...
OPENAI_API_KEY=sk-...
JWT_SECRET_KEY=<64-char hex>
```

### Optional
```env
TESSERACT_CMD=/usr/bin/tesseract  # OCR path (cross-platform)
STORAGE_PROVIDER=local            # local | s3
MAX_FILE_SIZE_MB=50
CHROMA_HOST=api.trychroma.com
CHROMA_API_KEY=ck-...
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register teacher
- `POST /api/auth/login` - Login (issues JWT + refresh token)
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - Logout (revoke refresh token)

### Schools
- `POST /api/schools/register` - Register new school

### Classes & Subjects
- `POST /api/classes` - Create class
- `GET /api/classes/school/{school_id}` - Get school classes
- `POST /api/subjects` - Create subject
- `GET /api/subjects/class/{class_id}` - Get class subjects

### Students
- `POST /api/students/add-single` - Add single student
- `POST /api/students/bulk-upload` - Bulk upload from Excel
- `POST /api/students/{id}/assign-subjects` - Assign subjects

### Content
- `POST /api/content/upload` - Upload content file
- `GET /api/content/{id}/status` - Check processing status
- `PATCH /api/content/{id}/publish` - Toggle publish status

### Chat
- `POST /api/chat/session/new` - Create chat session
- `POST /api/chat/message` - Send message to EduBot

### Analytics
- `GET /api/analytics/teacher/{id}/dashboard` - Teacher dashboard
- `GET /api/analytics/student/{id}/progress` - Student progress

## Security Features

1. **Token Rotation**: Refresh tokens rotate on each use; reuse triggers theft detection
2. **HttpOnly Cookies**: Refresh tokens stored in secure, httpOnly cookies
3. **Secure Passwords**: Cryptographically random passwords for students
4. **CORS Protection**: Configured for specific frontend URL
5. **Role-Based Access**: Different permissions for super_admin, teacher, student

## Deployment

### Production Checklist
- [ ] Set up PostgreSQL database (Neon recommended)
- [ ] Configure ChromaDB Cloud account
- [ ] Set up S3/R2 bucket for file storage
- [ ] Configure Tesseract OCR on server
- [ ] Set all environment variables
- [ ] Run Alembic migrations
- [ ] Build frontend (`npm run build`)
- [ ] Deploy backend (Uvicorn/Gunicorn)
- [ ] Deploy frontend (Vercel/Netlify)

## License

MIT
