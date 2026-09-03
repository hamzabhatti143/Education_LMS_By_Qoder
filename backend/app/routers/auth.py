from fastapi import APIRouter, Depends, HTTPException, status, Response, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
import hashlib

from app.database import get_db
from app.models.user import User
from app.models.school import School
from app.models.refresh_token import RefreshToken
from app.utils.auth import (
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    decode_access_token,
    hash_refresh_token,
)
from app.utils.types import UserLogin, UserRegister, ChangePasswordRequest, Token
from app.config import settings

router = APIRouter(prefix="/api/auth", tags=["authentication"])


@router.post("/register", response_model=dict)
def register_teacher(request: UserRegister, db: Session = Depends(get_db)):
    """Register a new teacher with school code."""
    # Check if email already exists
    existing_user = db.query(User).filter(User.email == request.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    # Verify school code
    school = db.query(School).filter(School.code == request.school_code).first()
    if not school:
        raise HTTPException(status_code=400, detail="Invalid school code")

    # Create user
    new_user = User(
        email=request.email,
        hashed_password=get_password_hash(request.password),
        full_name=request.full_name,
        role="teacher",
        school_id=school.id,
        is_verified=school.teacher_auto_approve,
        must_change_password=False,  # Teachers set their own password
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return {
        "message": "Registration successful",
        "user_id": new_user.id,
        "is_verified": new_user.is_verified,
    }


# Specific login endpoints (must come before generic /login)
@router.post("/login/admin")
def admin_login(request: UserLogin, response: Response, db: Session = Depends(get_db)):
    """Admin/Super Admin login - validates role is super_admin."""
    return _process_login(request, response, db, role="super_admin")


@router.post("/login/teacher")
def teacher_login(request: UserLogin, response: Response, db: Session = Depends(get_db)):
    """Teacher login - validates role is teacher."""
    return _process_login(request, response, db, role="teacher")


@router.post("/login/student")
def student_login(request: UserLogin, response: Response, db: Session = Depends(get_db)):
    """Student login - validates role is student and handles password change requirement."""
    return _process_login(request, response, db, role="student")


@router.post("/login")
def login(request: UserLogin, response: Response, db: Session = Depends(get_db)):
    """Generic login - works for all roles."""
    return _process_login(request, response, db, role=None)


def _process_login(request: UserLogin, response: Response, db: Session, role: str = None):
    """Internal function to process login with optional role validation."""
    # Find user by email
    user = db.query(User).filter(User.email == request.email).first()

    if not user or not verify_password(request.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    # Validate role if specified
    if role and user.role != role:
        raise HTTPException(
            status_code=403,
            detail=f"This endpoint is for {role} login only. Your account role is: {user.role}"
        )

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated")

    if not user.is_verified:
        raise HTTPException(status_code=403, detail="Account not verified. Please contact your administrator.")

    # Check if student must change password
    if user.must_change_password:
        return {
            "access_token": "",
            "token_type": "bearer",
            "refresh_token": "",
            "must_change_password": True,
            "user_id": user.id,
            "message": "You must change your password before continuing."
        }

    # Create access token
    access_token = create_access_token(
        data={"sub": str(user.id), "email": user.email, "role": user.role, "school_id": user.school_id}
    )

    # Create refresh token
    raw_refresh_token, token_hash = create_refresh_token()
    expires_at = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

    # Store refresh token in database
    refresh_token_record = RefreshToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=expires_at,
        revoked=False,
    )
    db.add(refresh_token_record)
    db.commit()

    # Set refresh token as httpOnly cookie
    response.set_cookie(
        key="refresh_token",
        value=raw_refresh_token,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        domain=None,  # Use current domain
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "refresh_token": raw_refresh_token,
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
            "school_id": user.school_id,
        }
    }


@router.post("/refresh", response_model=Token)
def refresh_token(request: Request, response: Response, db: Session = Depends(get_db)):
    """Refresh access token using refresh token from cookie."""
    # Get refresh token from cookie
    raw_token = request.cookies.get("refresh_token")
    if not raw_token:
        raise HTTPException(status_code=401, detail="No refresh token provided")

    # Hash the token to look it up
    token_hash = hash_refresh_token(raw_token)

    # Find token in database
    token_record = db.query(RefreshToken).filter(
        RefreshToken.token_hash == token_hash,
        RefreshToken.revoked == False,
    ).first()

    if not token_record:
        # Potential token reuse attack - revoke all tokens for this user
        if token_record:
            db.query(RefreshToken).filter(
                RefreshToken.user_id == token_record.user_id
            ).update({"revoked": True})
            db.commit()
        raise HTTPException(status_code=401, detail="Invalid or revoked refresh token")

    # Check expiration (SQLite returns naive datetimes)
    if token_record.expires_at < datetime.now(timezone.utc).replace(tzinfo=None):
        # Revoke expired token
        token_record.revoked = True
        db.commit()
        raise HTTPException(status_code=401, detail="Refresh token expired")

    # Get user
    user = db.query(User).filter(User.id == token_record.user_id).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")

    # Revoke old refresh token
    token_record.revoked = True
    db.commit()

    # Create new token pair
    access_token = create_access_token(
        data={"sub": str(user.id), "email": user.email, "role": user.role, "school_id": user.school_id}
    )

    new_raw_token, new_token_hash = create_refresh_token()
    new_expires_at = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

    # Store new refresh token
    new_token_record = RefreshToken(
        user_id=user.id,
        token_hash=new_token_hash,
        expires_at=new_expires_at,
        revoked=False,
    )
    db.add(new_token_record)
    db.commit()

    # Set new refresh token cookie
    response.set_cookie(
        key="refresh_token",
        value=new_raw_token,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "refresh_token": new_raw_token,
    }


@router.post("/logout")
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    """Logout and revoke refresh token."""
    # Get refresh token from cookie
    raw_token = request.cookies.get("refresh_token")
    if raw_token:
        token_hash = hash_refresh_token(raw_token)
        # Revoke token in database
        db.query(RefreshToken).filter(
            RefreshToken.token_hash == token_hash,
            RefreshToken.revoked == False,
        ).update({"revoked": True})
        db.commit()

    # Clear cookie
    response.delete_cookie(key="refresh_token")

    return {"message": "Logged out successfully"}


security = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
) -> User:
    """Dependency to get current user from Authorization header."""
    if not credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")

    payload = decode_access_token(credentials.credentials)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    user_id = int(payload.get("sub"))
    user = db.query(User).filter(User.id == user_id).first()

    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")

    return user


@router.get("/me")
def get_me(user: User = Depends(get_current_user)):
    """Get current user profile."""
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "school_id": user.school_id,
    }


@router.post("/change-password")
def change_password(
    request: ChangePasswordRequest,
    user_id: int = None,  # In production, extract from JWT token
    db: Session = Depends(get_db)
):
    """Change password (for forced first-login or regular changes)."""
    if not user_id:
        raise HTTPException(status_code=400, detail="user_id is required")
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Verify old password
    if not verify_password(request.old_password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Current password is incorrect")
    
    # Update password
    user.hashed_password = get_password_hash(request.new_password)
    user.must_change_password = False
    db.commit()
    
    return {"message": "Password changed successfully"}
