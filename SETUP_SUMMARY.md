# EduPlatform - Setup Complete & Running

## Current Status

### ✅ Backend Server
- **URL**: http://localhost:8006
- **Status**: Running
- **API Docs**: http://localhost:8006/docs
- **Health Check**: http://localhost:8006/health

### ✅ Frontend Server  
- **URL**: http://localhost:3000
- **Status**: Running (Next.js dev mode)
- **Updated**: API URL pointing to backend port 8006

## How to Login

### Test Credentials
**Admin Account**:
- Email: `admin@test.edu`
- Password: `testpass123`
- Role: super_admin

### Login Steps

1. **Open Browser**: Go to http://localhost:3000/login

2. **Enter Credentials**:
   - Email: `admin@test.edu`
   - Password: `testpass123`

3. **Click Login Button**

4. **Expected Result**: 
   - Should redirect to `/teacher/dashboard`
   - You'll see the teacher dashboard with stats

### If Login Doesn't Work

1. **Check Console**: Open browser DevTools (F12) → Console tab
2. **Look for errors**: The login page has console.log statements showing what's happening
3. **Common Issues**:
   - Backend not running on port 8006
   - CORS issues (should be configured)
   - Wrong credentials

### Manual Test (via curl)

Test if backend login works:
```bash
curl -X POST http://localhost:8006/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@test.edu","password":"testpass123"}'
```

Expected response:
```json
{
  "access_token": "eyJhbG...",
  "token_type": "bearer",
  "refresh_token": "...",
  "user": {
    "id": 1,
    "email": "admin@test.edu",
    "full_name": "Test School Admin",
    "role": "super_admin"
  }
}
```

## Database Configuration

### Current Database
- **Type**: SQLite (file-based)
- **Location**: `backend/eduplatform.db`
- **No setup required**: Works out of the box

### To Use PostgreSQL (Production)

If you want to use PostgreSQL instead:

1. **Install PostgreSQL** or use a cloud provider (Neon, Supabase, etc.)

2. **Get Connection String**:
   ```
   postgresql://user:password@host:port/database
   ```

3. **Update `.env` file** in `backend/`:
   ```env
   DATABASE_URL=postgresql://user:password@host:port/database
   ```

4. **Restart backend**:
   ```bash
   cd backend
   python init_db.py  # Create tables
   python -m uvicorn app.main:app --host 0.0.0.0 --port 8006
   ```

## Available Features

### Working Now:
✅ School Registration  
✅ User Login (all roles)  
✅ Role-specific login endpoints  
✅ Teacher Dashboard  
✅ Student Dashboard  
✅ JWT Authentication  
✅ Token Refresh  

### Ready to Test:
- Create Classes
- Add Students  
- Upload Content
- AI Tutor Chat
- View Analytics

## Troubleshooting

### Login Not Working?

1. **Check if backend is running**:
   ```bash
   curl http://localhost:8006/health
   ```
   Should return: `{"status":"healthy"}`

2. **Check browser console** for errors

3. **Verify credentials** are correct

4. **Try direct API call** (see curl test above)

### Frontend Not Loading?

1. **Check if frontend is running**:
   ```bash
   curl http://localhost:3000/
   ```

2. **Restart frontend**:
   ```bash
   cd frontend
   npm run dev
   ```

### Port Conflicts?

Backend ports used: 8000-8006  
Frontend port: 3000

To change backend port:
```bash
python -m uvicorn app.main:app --host 0.0.0.0 --port 8007
```

Then update `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:8007/api
```

## Quick Start Commands

### Start Backend
```bash
cd D:/edusystem/backend
python -m uvicorn app.main:app --host 0.0.0.0 --port 8006
```

### Start Frontend  
```bash
cd D:/edusystem/frontend
npm run dev
```

### Test Login
```bash
# Via browser: http://localhost:3000/login
# Or via API:
curl -X POST http://localhost:8006/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@test.edu","password":"testpass123"}'
```

---

**Everything is set up and ready to use!** 🎉

Just open http://localhost:3000/login in your browser and login with the test credentials.
