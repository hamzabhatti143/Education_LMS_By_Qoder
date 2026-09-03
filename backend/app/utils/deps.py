from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select

from app.database import get_db
from app.models.user import User
from app.models.student import Student, student_subjects_table
from app.models.subject import Subject
from app.models.class_ import Class
from app.routers.auth import get_current_user


def get_current_admin(user: User = Depends(get_current_user)) -> User:
    """Dependency that enforces super_admin role with a valid school."""
    if user.role != "super_admin":
        raise HTTPException(status_code=403, detail="This endpoint is for super admins only")
    if not user.school_id:
        raise HTTPException(status_code=400, detail="Admin account has no school assigned")
    return user


def require_school_class(class_id: int, admin: User, db: Session) -> Class:
    """Fetch a class, 404 if missing, 403 if it belongs to another school."""
    class_obj = db.query(Class).filter(Class.id == class_id).first()
    if not class_obj:
        raise HTTPException(status_code=404, detail="Class not found")
    if class_obj.school_id != admin.school_id:
        raise HTTPException(status_code=403, detail="This class belongs to another school")
    return class_obj


def require_school_user(user_id: int, admin: User, db: Session) -> User:
    """Fetch a user, 404 if missing, 403 if they belong to another school."""
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.school_id != admin.school_id:
        raise HTTPException(status_code=403, detail="This user belongs to another school")
    return target


def get_current_teacher(user: User = Depends(get_current_user)) -> User:
    """Dependency that enforces the teacher role for teacher-only endpoints."""
    if user.role != "teacher":
        raise HTTPException(status_code=403, detail="This endpoint is for teachers only")
    if not user.school_id:
        raise HTTPException(status_code=400, detail="Teacher account has no school assigned")
    return user


def authorize_teacher_scope(teacher_id: int, current_user: User, db: Session) -> None:
    """Authorize access to a specific teacher's data.

    A teacher may only access their own data; a super_admin may access
    teachers within their own school. Everyone else is rejected.
    """
    if current_user.role == "teacher":
        if current_user.id != teacher_id:
            raise HTTPException(status_code=403, detail="You can only access your own data")
    elif current_user.role == "super_admin":
        target = db.query(User).filter(User.id == teacher_id).first()
        if not target or target.school_id != current_user.school_id:
            raise HTTPException(status_code=403, detail="This teacher belongs to another school")
    else:
        raise HTTPException(status_code=403, detail="Not authorized to access teacher data")


def require_class_access(class_id: int, user: User, db: Session) -> Class:
    """Central class-level authorization primitive.

    Returns the Class if the user is allowed to access it, else raises:
      - 404 if the class does not exist
      - 403 if a teacher is not assigned to it, or the class belongs to
        another school (for admins), or the role is not permitted.

    A teacher is "assigned" to a class when Class.teacher_id == teacher.id
    (the existing one-teacher-per-class relationship). This is the single
    check every class-scoped teacher endpoint must funnel through so that a
    teacher can never reach a class by supplying an arbitrary classId.
    """
    class_obj = db.query(Class).filter(Class.id == class_id).first()
    if not class_obj:
        raise HTTPException(status_code=404, detail="Class not found")

    if user.role == "super_admin":
        if class_obj.school_id != user.school_id:
            raise HTTPException(status_code=403, detail="This class belongs to another school")
    elif user.role == "teacher":
        if class_obj.school_id != user.school_id:
            raise HTTPException(status_code=403, detail="This class belongs to another school")
        if class_obj.teacher_id != user.id:
            raise HTTPException(status_code=403, detail="This class is not assigned to you")
    else:
        raise HTTPException(status_code=403, detail="Not authorized to access this class")

    return class_obj


def get_current_student(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> tuple:
    """Dependency that returns (User, Student) for authenticated students."""
    if user.role != "student":
        raise HTTPException(status_code=403, detail="This endpoint is for students only")
    student = db.query(Student).filter(Student.user_id == user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")
    return user, student


def get_student_subject_ids(student: Student, db: Session) -> list:
    """Get subject IDs for a student — explicit assignments, or all active class subjects as fallback."""
    assigned = db.execute(
        select(student_subjects_table.c.subject_id).where(
            student_subjects_table.c.student_id == student.user_id
        )
    ).scalars().all()

    if assigned:
        return list(assigned)

    all_subjects = [r[0] for r in db.query(Subject.id).filter(
        Subject.class_id == student.class_id,
        Subject.is_active == True,
    ).all()]
    return all_subjects


def get_student_subjects(student: Student, db: Session) -> list:
    """Get Subject objects for a student."""
    subject_ids = get_student_subject_ids(student, db)
    if not subject_ids:
        return []
    return db.query(Subject).filter(
        Subject.id.in_(subject_ids),
        Subject.is_active == True,
    ).all()
