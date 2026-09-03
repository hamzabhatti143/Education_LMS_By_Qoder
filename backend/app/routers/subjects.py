from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from pydantic import BaseModel

from app.database import get_db
from app.models.subject import Subject
from app.models.class_ import Class
from app.models.user import User
from app.utils.types import SubjectCreate, SubjectResponse
from app.routers.auth import get_current_user
from app.utils.deps import require_class_access

router = APIRouter(prefix="/api/subjects", tags=["subjects"])


class SubjectUpdate(BaseModel):
    name: str


def _require_subject_access(subject_id: int, user: User, db: Session) -> Subject:
    """Fetch a subject and authorize via its parent class."""
    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    require_class_access(subject.class_id, user, db)
    return subject


@router.post("/", response_model=SubjectResponse)
def create_subject(
    subject_data: SubjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Create a new subject (only within a class the user is authorized for)."""
    class_obj = require_class_access(subject_data.class_id, current_user, db)

    new_subject = Subject(
        name=subject_data.name,
        class_id=subject_data.class_id,
        school_id=class_obj.school_id,
    )
    db.add(new_subject)
    db.commit()
    db.refresh(new_subject)

    return new_subject


@router.get("/class/{class_id}", response_model=List[SubjectResponse])
def get_class_subjects(
    class_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all subjects for a class the user is authorized for."""
    require_class_access(class_id, current_user, db)
    return db.query(Subject).filter(
        Subject.class_id == class_id,
        Subject.is_active == True
    ).all()


@router.get("/{subject_id}", response_model=SubjectResponse)
def get_subject(
    subject_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get subject details."""
    return _require_subject_access(subject_id, current_user, db)


@router.put("/{subject_id}", response_model=SubjectResponse)
def update_subject(
    subject_id: int,
    subject_data: SubjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update a subject's name."""
    subject = _require_subject_access(subject_id, current_user, db)
    subject.name = subject_data.name
    db.commit()
    db.refresh(subject)
    return subject


@router.delete("/{subject_id}")
def delete_subject(
    subject_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Soft-delete a subject."""
    subject = _require_subject_access(subject_id, current_user, db)
    subject.is_active = False
    db.commit()
    return {"message": "Subject deleted successfully"}
