# Login Fix - Complete Guide

## Problem
The login page at `http://localhost:3000/login` was not working because:
1. Frontend was pointing to wrong backend port (8000 instead of 8006)
2. Form submission needed better error handling and debugging

## What Was Fixed

### 1. Updated Backend API URL
**File**: `frontend/.env.local`
- Changed from: `http://localhost:8000/api`
- Changed to: `http://localhost:8006/api`

### 2. Enhanced Login Page
**File**: `frontend/src/app/(auth)/login/page.tsx`
- Added console.log statements for debugging
- Added support for password change requirement
- Improved error messages
- Better user info extraction from JWT

### 3. Created Test Page
**File**: `test-login.html`
- Standalone HTML page to test login independently
- Shows full response and JWT decoding
- Auto-redirects on successful login

## How to Login Now

### Option 1: Use Main Login Page

1. **Open**: http://localhost:3000/login

2. **Enter Credentials**:
   - Email: `admin@test.edu`
   - Password: `testpass123`

3. **Click Login**

4. **Check Browser Console** (F12 → Console tab):
   - You'll see: "Attempting login with: admin@test.edu"
   - Then: "Login response: {...}"
   - Then: "JWT payload: {...}"
   - Finally redirects to dashboard

### Option 2: Use Test Page

1. **Open**: `file:///D:/edusystem/test-login.html` in your browser

2. **Credentials are pre-filled**, just click "Login"

3. **See full response** displayed on the page

4. **Auto-redirects** to dashboard on success

### Option 3: Direct API Test

```bash
curl -X POST http://localhost:8006/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@test.edu","password":"testpass123"}'
```

Expected Response:
```json
{
  "access_token": "eyJhbG...",
  "token_type": "bearer",
  "refresh_token": "..."
}
```

## Current Server Status

✅ **Backend**: Running on http://localhost:8006  
✅ **Frontend**: Running on http://localhost:3000  
✅ **Database**: SQLite (backend/eduplatform.db)  
✅ **API Docs**: http://localhost:8006/docs  

## Test Credentials

### Admin Account
- **Email**: admin@test.edu
- **Password**: testpass123
- **Role**: super_admin
- **Redirects to**: /teacher/dashboard

### Second Admin
- **Email**: bhattihamza11174@gmail.com
- **Password**: (whatever you set during registration)
- **Role**: super_admin

## Troubleshooting

### If Login Button Doesn't Work

1. **Open Browser DevTools** (Press F12)
2. **Go to Console tab**
3. **Try logging in again**
4. **Look for errors** in red text

Common errors:
- `ERR_CONNECTION_REFUSED` → Backend not running on port 8006
- `401 Unauthorized` → Wrong email or password
- `CORS error` → Backend CORS not configured correctly

### If You See "Login failed"

Check the error message:
- "Invalid email or password" → Credentials are wrong
- "Account not verified" → Contact admin to verify account
- "Account is deactivated" → Account was disabled

### Backend Not Responding?

Test it:
```bash
curl http://localhost:8006/health
```

Should return: `{"status":"healthy"}`

If not, restart backend:
```bash
cd D:/edusystem/backend
python -m uvicorn app.main:app --host 0.0.0.0 --port 8006
```

### Frontend Not Loading?

Test it:
```bash
curl http://localhost:3000/
```

Should return HTML content.

If not, restart frontend:
```bash
cd D:/edusystem/frontend
npm run dev
```

## Database URL Question

You asked: *"can add db url then it will run?"*

**Answer**: The database is already configured and working!

- **Current DB**: SQLite (file-based, no setup needed)
- **Location**: `backend/eduplatform.db`
- **Status**: ✅ Working

To use PostgreSQL instead:

1. Get PostgreSQL connection string:
   ```
   postgresql://user:password@host:port/database
   ```

2. Edit `backend/.env`:
   ```env
   DATABASE_URL=postgresql://user:password@host:port/database
   ```

3. Restart backend:
   ```bash
   cd backend
   python init_db.py
   python -m uvicorn app.main:app --host 0.0.0.0 --port 8006
   ```

But **SQLite works perfectly** for development and testing!

## Next Steps After Login

Once you successfully login, you'll see the Teacher Dashboard with:
- Total Classes
- Total Students
- Content Uploaded
- Average Score

From there you can:
1. Create classes
2. Add subjects
3. Add students
4. Upload content
5. View analytics

---

## Quick Start Checklist

- [x] Backend running on port 8006
- [x] Frontend running on port 3000
- [x] Database initialized
- [x] API URL configured
- [x] Test credentials ready

**Everything is ready!** Just open http://localhost:3000/login and login with the test credentials above.

If you still have issues, use the test page at `D:/edusystem/test-login.html` for easier debugging.
