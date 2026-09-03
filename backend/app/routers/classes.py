from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.models.class_ import Class
from app.models.user import User
from app.utils.types import ClassCreate, ClassUpdate, ClassResponse
from app.routers.auth import get_current_user
from app.utils.deps import require_class_access

router = APIRouter(prefix="/api/classes", tags=["classes"])


@router.post("/", response_model=ClassResponse)
def create_class(
    class_data: ClassCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Create a new class.

    A teacher may only create classes owned by themselves (the requested
    teacher_id is ignored for teachers to prevent assigning to others). A
    super_admin may assign to any teacher within their own school.
    """
    if current_user.role == "teacher":
        teacher_id = current_user.id
        school_id = current_user.school_id
    elif current_user.role == "super_admin":
        teacher = db.query(User).filter(User.id == class_data.teacher_id).first()
        if not teacher or not teacher.is_active:
            raise HTTPException(status_code=404, detail="Assigned user not found or inactive")
        if teacher.school_id != current_user.school_id:
            raise HTTPException(status_code=403, detail="Cannot assign a teacher from another school")
        teacher_id = teacher.id
        school_id = current_user.school_id
    else:
        raise HTTPException(status_code=403, detail="Not authorized to create classes")

    new_class = Class(name=class_data.name, school_id=school_id, teacher_id=teacher_id)
    db.add(new_class)
    db.commit()
    db.refresh(new_class)

    return new_class


@router.get("/school/{school_id}", response_model=List[ClassResponse])
def get_school_classes(
    school_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get classes for a school, scoped to the authenticated user.

    Teachers receive ONLY their assigned classes; super_admins receive all
    classes in their own school. Cross-school access is rejected.
    """
    if school_id != current_user.school_id:
        raise HTTPException(status_code=403, detail="Cannot access another school's classes")

    query = db.query(Class).filter(Class.school_id == school_id, Class.is_active == True)
    if current_user.role == "teacher":
        query = query.filter(Class.teacher_id == current_user.id)
    elif current_user.role != "super_admin":
        raise HTTPException(status_code=403, detail="Not authorized")

    return query.all()


@router.get("/{class_id}", response_model=ClassResponse)
def get_class(
    class_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get class details (only if assigned to the teacher / same school for admin)."""
    return require_class_access(class_id, current_user, db)


@router.patch("/{class_id}/deactivate")
def deactivate_class(
    class_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Deactivate a class."""
    class_obj = require_class_access(class_id, current_user, db)
    class_obj.is_active = False
    db.commit()
    return {"message": "Class deactivated"}


@router.put("/{class_id}", response_model=ClassResponse)
def update_class(
    class_id: int,
    class_data: ClassUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Rename a class."""
    class_obj = require_class_access(class_id, current_user, db)
    class_obj.name = class_data.name.strip()
    db.commit()
    db.refresh(class_obj)
    return class_obj


@router.delete("/{class_id}")
def delete_class(
    class_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Soft-delete a class."""
    class_obj = require_class_access(class_id, current_user, db)
    class_obj.is_active = False
    db.commit()
    return {"message": "Class deleted successfully"}
