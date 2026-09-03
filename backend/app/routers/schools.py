from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import secrets
import string

from app.database import get_db
from app.models.school import School
from app.models.user import User
from app.utils.auth import get_password_hash
from app.utils.types import SchoolRegister, SchoolResponse

router = APIRouter(prefix="/api/schools", tags=["schools"])


def generate_school_code(name: str) -> str:
    """Generate a unique school code from name."""
    # Take first 3 letters of each word, uppercase
    words = name.split()
    code_parts = [word[:3].upper() for word in words if len(word) >= 3]
    base_code = "".join(code_parts) if code_parts else "SCH"

    # Add random suffix to ensure uniqueness
    random_suffix = ''.join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(4))
    return f"{base_code}{random_suffix}"


@router.post("/register", response_model=dict)
def register_school(request: SchoolRegister, db: Session = Depends(get_db)):
    """Register a new school and create super admin."""
    # Check if email already exists
    existing_user = db.query(User).filter(User.email == request.admin_email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    # Generate unique school code
    school_code = generate_school_code(request.school_name)

    # Ensure code is unique (retry if collision)
    attempts = 0
    while db.query(School).filter(School.code == school_code).first():
        school_code = generate_school_code(request.school_name)
        attempts += 1
        if attempts > 10:
            raise HTTPException(status_code=500, detail="Could not generate unique school code")

    # Create school
    new_school = School(
        name=request.school_name,
        code=school_code,
        institution_type=request.institution_type,
        is_active=True,
        teacher_auto_approve=False,
    )
    db.add(new_school)
    db.flush()  # Get school ID

    # Create super admin user
    admin_user = User(
        email=request.admin_email,
        hashed_password=get_password_hash(request.password),
        full_name=f"{request.school_name} Admin",
        role="super_admin",
        school_id=new_school.id,
        is_verified=True,
        must_change_password=False,
    )
    db.add(admin_user)
    db.commit()

    return {
        "message": "School registered successfully",
        "school_id": new_school.id,
        "school_code": school_code,
        "admin_id": admin_user.id,
    }


@router.get("/{school_id}", response_model=SchoolResponse)
def get_school(school_id: int, db: Session = Depends(get_db)):
    """Get school details."""
    school = db.query(School).filter(School.id == school_id).first()
    if not school:
        raise HTTPException(status_code=404, detail="School not found")
    return school


@router.patch("/{school_id}/settings")
def update_school_settings(school_id: int, settings_data: dict, db: Session = Depends(get_db)):
    """Update school settings (teacher auto-approve, etc.)."""
    school = db.query(School).filter(School.id == school_id).first()
    if not school:
        raise HTTPException(status_code=404, detail="School not found")

    if "teacher_auto_approve" in settings_data:
        school.teacher_auto_approve = settings_data["teacher_auto_approve"]

    db.commit()
    return {"message": "Settings updated", "school_id": school.id}
