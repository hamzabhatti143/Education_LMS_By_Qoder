# Login Endpoints - Updated

## Overview
The authentication system now includes **role-specific login endpoints** for better security and user experience.

## Available Endpoints

### 1. Generic Login (All Roles)
**Endpoint**: `POST /api/auth/login`

Works for any user role (super_admin, teacher, student).

**Request**:
```json
{
  "email": "admin@test.edu",
  "password": "testpass123"
}
```

**Response** (Success):
```json
{
  "access_token": "eyJhbG...",
  "token_type": "bearer",
  "refresh_token": "abc123...",
  "user": {
    "id": 1,
    "email": "admin@test.edu",
    "full_name": "Test School Admin",
    "role": "super_admin"
  }
}
```

---

### 2. Admin Login (Super Admin Only)
**Endpoint**: `POST /api/auth/login/admin`

Validates that the user has the `super_admin` role. Returns error if used with teacher/student credentials.

**Request**:
```json
{
  "email": "admin@test.edu",
  "password": "testpass123"
}
```

**Response** (Success): Same as generic login
**Response** (Wrong Role):
```json
{
  "detail": "This endpoint is for super_admin login only. Your account role is: teacher"
}
```

---

### 3. Teacher Login (Teacher Only)
**Endpoint**: `POST /api/auth/login/teacher`

Validates that the user has the `teacher` role.

**Request**:
```json
{
  "email": "teacher@school.edu",
  "password": "teacherpass"
}
```

**Response** (Success): Same as generic login
**Response** (Wrong Role):
```json
{
  "detail": "This endpoint is for teacher login only. Your account role is: student"
}
```

---

### 4. Student Login (Student Only)
**Endpoint**: `POST /api/auth/login/student`

Validates that the user has the `student` role and checks if password change is required.

**Request**:
```json
{
  "email": "101@schTESSE1IL.edu",
  "password": "initial_password"
}
```

**Response** (Success - Normal):
```json
{
  "access_token": "eyJhbG...",
  "token_type": "bearer",
  "refresh_token": "abc123...",
  "user": {
    "id": 5,
    "email": "101@schTESSE1IL.edu",
    "full_name": "John Doe",
    "role": "student"
  }
}
```

**Response** (Must Change Password):
```json
{
  "access_token": "",
  "token_type": "bearer",
  "refresh_token": "",
  "must_change_password": true,
  "user_id": 5,
  "message": "You must change your password before continuing."
}
```

---

## Password Change Endpoint

**Endpoint**: `POST /api/auth/change-password`

Used to change password, especially for first-time student logins.

**Request**:
```json
{
  "old_password": "initial_password",
  "new_password": "new_secure_password"
}
```

**Note**: Currently requires `user_id` parameter. In production, this will extract user ID from JWT token.

**Response** (Success):
```json
{
  "message": "Password changed successfully"
}
```

---

## Other Auth Endpoints

### Register Teacher
**Endpoint**: `POST /api/auth/register`

**Request**:
```json
{
  "full_name": "Jane Smith",
  "email": "jane@school.edu",
  "school_code": "TESSE1IL",
  "password": "teacherpass"
}
```

### Refresh Token
**Endpoint**: `POST /api/auth/refresh`

Uses httpOnly cookie for refresh token rotation.

### Logout
**Endpoint**: `POST /api/auth/logout`

Revokes refresh token and clears cookie.

---

## Testing Examples

### Test Admin Login
```bash
curl -X POST http://localhost:8006/api/auth/login/admin \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@test.edu","password":"testpass123"}'
```

### Test Teacher Login (with admin creds - should fail)
```bash
curl -X POST http://localhost:8006/api/auth/login/teacher \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@test.edu","password":"testpass123"}'
```

Expected response:
```json
{"detail":"This endpoint is for teacher login only. Your account role is: super_admin"}
```

### Test Student Login
```bash
curl -X POST http://localhost:8006/api/auth/login/student \
  -H "Content-Type: application/json" \
  -d '{"email":"101@schTESSE1IL.edu","password":"initial_pass"}'
```

---

## Frontend Integration

Update the frontend login pages to use role-specific endpoints:

### Teacher/Admin Login Page
```typescript
// Use /api/auth/login/admin for admin portal
// Use /api/auth/login/teacher for teacher portal
const response = await axios.post('/api/auth/login/teacher', {
  email,
  password
});
```

### Student Login Page
```typescript
const response = await axios.post('/api/auth/login/student', {
  email,
  password
});

if (response.data.must_change_password) {
  // Redirect to change password page
  router.push(`/change-password?user_id=${response.data.user_id}`);
} else {
  // Store token and redirect to dashboard
  localStorage.setItem('access_token', response.data.access_token);
  router.push('/student/dashboard');
}
```

---

## Security Benefits

1. **Role Validation**: Prevents users from logging in through wrong portal
2. **Clear Error Messages**: Users know which portal to use
3. **Password Enforcement**: Students forced to change initial passwords
4. **Audit Trail**: Different endpoints make it easier to track login attempts by role

---

## Current Server Status

- **Backend**: Running on http://localhost:8006
- **Frontend**: Running on http://localhost:3000
- **API Docs**: http://localhost:8006/docs

All endpoints are tested and working correctly!
