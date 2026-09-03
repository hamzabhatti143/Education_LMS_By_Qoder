from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional

from app.database import get_db
from app.models.user import User
from app.models.student import Student
from app.models.class_ import Class
from app.models.subject import Subject
from app.models.school import School
from app.models.content import Content
from app.utils.deps import get_current_admin, require_school_class, require_school_user
from app.utils.auth import get_password_hash, verify_password, generate_secure_password
from app.utils.types import (
    TeacherCreate, TeacherUpdate, TeacherStatusUpdate, TeacherClassAssignment,
    AdminClassCreate, AdminClassUpdate,
    SchoolSettingsUpdate, AdminChangePassword,
    StudentAdd, StudentUpdate,
)

router = APIRouter(prefix="/api/admin", tags=["admin"])


# ─── Dashboard ────────────────────────────────────────────────────────────────

@router.get("/dashboard")
def admin_dashboard(admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    sid = admin.school_id

    total_teachers = db.query(User).filter(
        User.school_id == sid, User.role == "teacher", User.is_active == True
    ).count()

    class_ids = [r[0] for r in db.query(Class.id).filter(
        Class.school_id == sid, Class.is_active == True
    ).all()]
    total_classes = len(class_ids)

    total_students = db.query(Student).join(User, User.id == Student.user_id).filter(
        User.school_id == sid, User.is_active == True
    ).count()

    total_content = db.query(Content).filter(Content.school_id == sid).count()

    # Recent uploads
    recent_content_rows = db.query(Content).filter(
        Content.school_id == sid
    ).order_by(Content.created_at.desc()).limit(5).all()

    recent_content = []
    for c in recent_content_rows:
        uploader = db.query(User).filter(User.id == c.uploaded_by).first()
        subject = db.query(Subject).filter(Subject.id == c.subject_id).first()
        recent_content.append({
            "id": c.id,
            "title": c.title,
            "chapter_name": c.chapter_name,
            "file_type": c.file_type,
            "is_published": c.is_published,
            "uploaded_by": uploader.full_name if uploader else "Unknown",
            "subject_name": subject.name if subject else "Unknown",
            "created_at": c.created_at.isoformat() if c.created_at else None,
        })

    # Classes overview with student counts
    classes_overview = []
    for cid in class_ids:
        cls = db.query(Class).filter(Class.id == cid).first()
        student_count = db.query(Student).join(User, User.id == Student.user_id).filter(
            Student.class_id == cid, User.is_active == True
        ).count()
        teacher = db.query(User).filter(User.id == cls.teacher_id).first()
        classes_overview.append({
            "id": cls.id,
            "name": cls.name,
            "student_count": student_count,
            "teacher_name": teacher.full_name if teacher else "Unassigned",
        })

    return {
        "stats": {
            "total_teachers": total_teachers,
            "total_students": total_students,
            "total_classes": total_classes,
            "total_content": total_content,
        },
        "recent_content": recent_content,
        "classes_overview": classes_overview,
    }


# ─── School Settings ──────────────────────────────────────────────────────────

@router.get("/school")
def get_school(admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    school = db.query(School).filter(School.id == admin.school_id).first()
    if not school:
        raise HTTPException(status_code=404, detail="School not found")
    return {
        "id": school.id,
        "name": school.name,
        "code": school.code,
        "institution_type": school.institution_type,
        "is_active": school.is_active,
        "teacher_auto_approve": school.teacher_auto_approve,
        "created_at": school.created_at.isoformat() if school.created_at else None,
    }


@router.patch("/school")
def update_school(
    data: SchoolSettingsUpdate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    school = db.query(School).filter(School.id == admin.school_id).first()
    if not school:
        raise HTTPException(status_code=404, detail="School not found")

    if data.name is not None:
        school.name = data.name
    if data.institution_type is not None:
        school.institution_type = data.institution_type
    if data.teacher_auto_approve is not None:
        school.teacher_auto_approve = data.teacher_auto_approve

    db.commit()
    return {"message": "School settings updated"}


@router.post("/change-password")
def change_password(
    data: AdminChangePassword,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if not verify_password(data.old_password, admin.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    if len(data.new_password) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters")

    admin.hashed_password = get_password_hash(data.new_password)
    admin.must_change_password = False
    db.commit()
    return {"message": "Password changed successfully"}


# ─── Teachers ─────────────────────────────────────────────────────────────────

@router.get("/teachers")
def list_teachers(admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    sid = admin.school_id
    teachers = db.query(User).filter(
        User.school_id == sid, User.role == "teacher"
    ).order_by(User.created_at.desc()).all()

    class_counts = dict(db.query(Class.teacher_id, func.count(Class.id))
        .filter(Class.school_id == sid, Class.is_active == True)
        .group_by(Class.teacher_id).all())

    student_counts = {}
    for cid in db.query(Class.id).filter(Class.school_id == sid, Class.is_active == True):
        cid = cid[0]
        cls = db.query(Class).filter(Class.id == cid).first()
        if cls and cls.teacher_id:
            cnt = db.query(Student).join(User, User.id == Student.user_id).filter(
                Student.class_id == cid, User.is_active == True
            ).count()
            student_counts[cls.teacher_id] = student_counts.get(cls.teacher_id, 0) + cnt

    content_counts = dict(db.query(Content.uploaded_by, func.count(Content.id))
        .filter(Content.school_id == sid)
        .group_by(Content.uploaded_by).all())

    result = []
    for t in teachers:
        result.append({
            "id": t.id,
            "full_name": t.full_name,
            "email": t.email,
            "is_active": t.is_active,
            "is_verified": t.is_verified,
            "class_count": class_counts.get(t.id, 0),
            "student_count": student_counts.get(t.id, 0),
            "content_count": content_counts.get(t.id, 0),
            "created_at": t.created_at.isoformat() if t.created_at else None,
        })

    return result


@router.post("/teachers")
def create_teacher(
    data: TeacherCreate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    sid = admin.school_id

    existing = db.query(User).filter(User.email == data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="A user with this email already exists")

    password = data.password if data.password else generate_secure_password(12)

    teacher = User(
        email=data.email,
        hashed_password=get_password_hash(password),
        full_name=data.full_name,
        role="teacher",
        school_id=sid,
        is_verified=True,
        must_change_password=True,
    )
    db.add(teacher)
    db.commit()

    return {
        "message": "Teacher created successfully",
        "id": teacher.id,
        "email": teacher.email,
        "initial_password": password,
    }


@router.put("/teachers/{teacher_id}")
def update_teacher(
    teacher_id: int,
    data: TeacherUpdate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    teacher = require_school_user(teacher_id, admin, db)
    if teacher.role != "teacher":
        raise HTTPException(status_code=400, detail="User is not a teacher")

    if data.full_name is not None:
        teacher.full_name = data.full_name
    if data.email is not None and data.email != teacher.email:
        existing = db.query(User).filter(User.email == data.email, User.id != teacher.id).first()
        if existing:
            raise HTTPException(status_code=400, detail="Email already in use")
        teacher.email = data.email

    db.commit()
    return {"message": "Teacher updated successfully"}


@router.patch("/teachers/{teacher_id}/status")
def set_teacher_status(
    teacher_id: int,
    data: TeacherStatusUpdate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    teacher = require_school_user(teacher_id, admin, db)
    if teacher.role != "teacher":
        raise HTTPException(status_code=400, detail="User is not a teacher")

    teacher.is_active = data.is_active
    db.commit()
    return {"message": f"Teacher {'activated' if data.is_active else 'deactivated'}"}


@router.delete("/teachers/{teacher_id}")
def delete_teacher(
    teacher_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    teacher = require_school_user(teacher_id, admin, db)
    if teacher.role != "teacher":
        raise HTTPException(status_code=400, detail="User is not a teacher")

    active_classes = db.query(Class).filter(
        Class.teacher_id == teacher_id, Class.is_active == True
    ).all()
    if active_classes:
        names = ", ".join(c.name for c in active_classes)
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete teacher — still assigned to active classes: {names}",
        )

    teacher.is_active = False
    db.commit()
    return {"message": "Teacher deleted successfully"}


# ─── Teacher ↔ Class Assignment ───────────────────────────────────────────────
# Reuses the existing Class.teacher_id relationship (one teacher per class).
# "Assigned" = classes whose teacher_id is this teacher; "unassigning" reverts a
# class to the admin (the same fallback used when a class is created without a
# teacher), so a class always has an owner.

def _assignment_class_item(cls: Class, db: Session) -> dict:
    student_count = db.query(Student).join(User, User.id == Student.user_id).filter(
        Student.class_id == cls.id, User.is_active == True
    ).count()
    holder = db.query(User).filter(User.id == cls.teacher_id).first()
    return {
        "id": cls.id,
        "name": cls.name,
        "student_count": student_count,
        "current_teacher_id": cls.teacher_id,
        "current_teacher_name": holder.full_name if holder else None,
    }


@router.get("/teachers/{teacher_id}/classes")
def get_teacher_class_assignments(
    teacher_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Return a teacher's assigned classes and the other classes available to assign."""
    teacher = require_school_user(teacher_id, admin, db)
    if teacher.role != "teacher":
        raise HTTPException(status_code=400, detail="User is not a teacher")

    classes = db.query(Class).filter(
        Class.school_id == admin.school_id, Class.is_active == True
    ).order_by(Class.name).all()

    assigned, available = [], []
    for cls in classes:
        item = _assignment_class_item(cls, db)
        (assigned if cls.teacher_id == teacher_id else available).append(item)

    return {
        "teacher": {"id": teacher.id, "full_name": teacher.full_name, "email": teacher.email},
        "assigned": assigned,
        "available": available,
    }


@router.put("/teachers/{teacher_id}/classes")
def set_teacher_class_assignments(
    teacher_id: int,
    data: TeacherClassAssignment,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Set the exact set of classes assigned to a teacher (assign + unassign in one call).

    Classes newly listed are assigned to the teacher; classes previously assigned
    to this teacher but omitted are unassigned (reverted to the admin). Every
    class must belong to the admin's own school (cross-school assignment is rejected).
    """
    teacher = require_school_user(teacher_id, admin, db)
    if teacher.role != "teacher":
        raise HTTPException(status_code=400, detail="User is not a teacher")

    requested = set(data.class_ids)
    found: dict[int, Class] = {}
    if requested:
        rows = db.query(Class).filter(Class.id.in_(requested)).all()
        found = {c.id: c for c in rows}
        for cid in requested:
            cls = found.get(cid)
            if not cls:
                raise HTTPException(status_code=404, detail=f"Class {cid} not found")
            if cls.school_id != admin.school_id:
                raise HTTPException(status_code=403, detail="Cannot assign a class from another school")

    # Currently-assigned classes for this teacher within the school.
    current = db.query(Class).filter(
        Class.school_id == admin.school_id, Class.teacher_id == teacher_id
    ).all()

    # Assign the requested classes.
    for cid in requested:
        found[cid].teacher_id = teacher_id

    # Unassign any class removed from the set (revert ownership to the admin).
    for cls in current:
        if cls.id not in requested:
            cls.teacher_id = admin.id

    db.commit()
    return {
        "message": f"Class assignments updated for {teacher.full_name}",
        "assigned_class_ids": sorted(requested),
    }


# ─── Students ─────────────────────────────────────────────────────────────────

@router.get("/students")
def list_students(
    class_id: Optional[int] = Query(None),
    search: Optional[str] = Query(None),
    include_inactive: bool = Query(False),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    sid = admin.school_id

    query = db.query(Student, User).join(User, User.id == Student.user_id).filter(
        User.school_id == sid
    )

    if not include_inactive:
        query = query.filter(User.is_active == True)

    if class_id is not None:
        require_school_class(class_id, admin, db)
        query = query.filter(Student.class_id == class_id)

    if search:
        term = f"%{search}%"
        query = query.filter(
            (User.full_name.ilike(term)) | (Student.roll_number.ilike(term))
        )

    rows = query.order_by(User.full_name).all()

    result = []
    for student, user in rows:
        cls = db.query(Class).filter(Class.id == student.class_id).first()
        result.append({
            "id": student.id,
            "user_id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "roll_number": student.roll_number,
            "class_id": student.class_id,
            "class_name": cls.name if cls else "Unknown",
            "is_active": user.is_active,
            "must_change_password": user.must_change_password,
        })

    return result


@router.post("/students")
def create_student(
    data: StudentAdd,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    sid = admin.school_id
    class_obj = require_school_class(data.class_id, admin, db)

    roll = data.roll_no.strip()
    name = data.full_name.strip()
    if not roll or not name:
        raise HTTPException(status_code=400, detail="Full name and roll number are required")

    dup = db.query(Student).join(User, User.id == Student.user_id).filter(
        Student.roll_number == roll,
        User.school_id == sid,
        User.is_active == True,
    ).first()
    if dup:
        dup_user = db.query(User).filter(User.id == dup.user_id).first()
        dup_class = db.query(Class).filter(Class.id == dup.class_id).first()
        raise HTTPException(
            status_code=400,
            detail=f"Roll number {roll} is already assigned to {dup_user.full_name} in class {dup_class.name if dup_class else 'Unknown'}. "
                   f"A student can only be enrolled in one class.",
        )

    school = db.query(School).filter(School.id == sid).first()
    email = f"{roll}@sch{school.code.lower()}.edu"

    existing_user = db.query(User).filter(User.email == email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Student with this roll number already exists")

    initial_password = generate_secure_password(12)

    new_user = User(
        email=email,
        hashed_password=get_password_hash(initial_password),
        full_name=name,
        role="student",
        school_id=sid,
        is_verified=True,
        must_change_password=True,
    )
    db.add(new_user)
    db.flush()

    new_student = Student(
        user_id=new_user.id,
        class_id=data.class_id,
        school_id=sid,
        roll_number=roll,
    )
    db.add(new_student)

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=400, detail="Student with this roll number already exists in this school")

    return {
        "message": "Student added successfully",
        "student_id": new_student.id,
        "user_id": new_user.id,
        "email": email,
        "initial_password": initial_password,
    }


@router.put("/students/{student_id}")
def update_student(
    student_id: int,
    data: StudentUpdate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    user = db.query(User).filter(User.id == student.user_id).first()
    if not user or user.school_id != admin.school_id:
        raise HTTPException(status_code=403, detail="This student belongs to another school")

    new_roll = data.roll_no.strip()
    user.full_name = data.full_name.strip()

    if new_roll != student.roll_number:
        dup = db.query(Student).join(User, User.id == Student.user_id).filter(
            Student.roll_number == new_roll,
            User.school_id == admin.school_id,
            User.is_active == True,
            User.id != user.id,
        ).first()
        if dup:
            dup_user = db.query(User).filter(User.id == dup.user_id).first()
            raise HTTPException(
                status_code=400,
                detail=f"Roll number {new_roll} is already assigned to {dup_user.full_name} in this school",
            )

        school = db.query(School).filter(School.id == admin.school_id).first()
        user.email = f"{new_roll}@sch{school.code.lower()}.edu"
        student.roll_number = new_roll

    db.commit()
    return {"message": "Student updated successfully", "email": user.email}


@router.delete("/students/{student_id}")
def delete_student(
    student_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    user = db.query(User).filter(User.id == student.user_id).first()
    if not user or user.school_id != admin.school_id:
        raise HTTPException(status_code=403, detail="This student belongs to another school")

    user.is_active = False
    db.commit()
    return {"message": "Student removed successfully"}


# ─── Classes ──────────────────────────────────────────────────────────────────

@router.get("/classes")
def list_classes(admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    sid = admin.school_id
    classes = db.query(Class).filter(
        Class.school_id == sid, Class.is_active == True
    ).order_by(Class.name).all()

    result = []
    for cls in classes:
        student_count = db.query(Student).join(User, User.id == Student.user_id).filter(
            Student.class_id == cls.id, User.is_active == True
        ).count()
        subject_count = db.query(Subject).filter(
            Subject.class_id == cls.id, Subject.is_active == True
        ).count()
        content_count = db.query(Content).filter(Content.class_id == cls.id).count()
        teacher = db.query(User).filter(User.id == cls.teacher_id).first()

        result.append({
            "id": cls.id,
            "name": cls.name,
            "teacher_id": cls.teacher_id,
            "teacher_name": teacher.full_name if teacher else "Unassigned",
            "student_count": student_count,
            "subject_count": subject_count,
            "content_count": content_count,
        })

    return result


@router.post("/classes")
def create_class(
    data: AdminClassCreate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    sid = admin.school_id
    teacher_id = data.teacher_id

    if teacher_id:
        teacher = require_school_user(teacher_id, admin, db)
        if teacher.role != "teacher":
            raise HTTPException(status_code=400, detail="Assigned user is not a teacher")
    else:
        teacher_id = admin.id

    existing = db.query(Class).filter(
        Class.school_id == sid, Class.name == data.name, Class.is_active == True
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="A class with this name already exists")

    cls = Class(
        name=data.name,
        school_id=sid,
        teacher_id=teacher_id,
    )
    db.add(cls)
    db.commit()
    return {"message": "Class created", "id": cls.id}


@router.put("/classes/{class_id}")
def update_class(
    class_id: int,
    data: AdminClassUpdate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    cls = require_school_class(class_id, admin, db)

    if data.name is not None:
        dup = db.query(Class).filter(
            Class.school_id == admin.school_id,
            Class.name == data.name,
            Class.is_active == True,
            Class.id != class_id,
        ).first()
        if dup:
            raise HTTPException(status_code=400, detail="A class with this name already exists")
        cls.name = data.name

    if data.teacher_id is not None:
        if data.teacher_id:
            require_school_user(data.teacher_id, admin, db)
        cls.teacher_id = data.teacher_id or admin.id

    db.commit()
    return {"message": "Class updated"}


@router.delete("/classes/{class_id}")
def delete_class(
    class_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    cls = require_school_class(class_id, admin, db)
    cls.is_active = False
    db.commit()
    return {"message": "Class deleted"}


@router.get("/classes/{class_id}/students")
def get_class_students(
    class_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    cls = require_school_class(class_id, admin, db)

    students = db.query(Student, User).join(User, User.id == Student.user_id).filter(
        Student.class_id == class_id
    ).order_by(Student.roll_number).all()

    result = []
    for student, user in students:
        result.append({
            "id": student.id,
            "user_id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "roll_number": student.roll_number,
            "is_active": user.is_active,
            "must_change_password": user.must_change_password,
        })

    return {
        "class": {"id": cls.id, "name": cls.name},
        "students": result,
    }


# ─── Content ──────────────────────────────────────────────────────────────────

@router.get("/content")
def list_content(
    class_id: Optional[int] = Query(None),
    subject_id: Optional[int] = Query(None),
    teacher_id: Optional[int] = Query(None),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    sid = admin.school_id
    query = db.query(Content).filter(Content.school_id == sid)

    if class_id is not None:
        query = query.filter(Content.class_id == class_id)
    if subject_id is not None:
        query = query.filter(Content.subject_id == subject_id)
    if teacher_id is not None:
        query = query.filter(Content.uploaded_by == teacher_id)

    rows = query.order_by(Content.created_at.desc()).all()

    result = []
    for c in rows:
        uploader = db.query(User).filter(User.id == c.uploaded_by).first()
        subject = db.query(Subject).filter(Subject.id == c.subject_id).first()
        cls = db.query(Class).filter(Class.id == c.class_id).first()
        result.append({
            "id": c.id,
            "title": c.title,
            "chapter_name": c.chapter_name,
            "file_type": c.file_type,
            "is_published": c.is_published,
            "is_processed": c.is_processed,
            "processing_status": c.processing_status,
            "uploaded_by": uploader.full_name if uploader else "Unknown",
            "uploaded_by_id": c.uploaded_by,
            "subject_name": subject.name if subject else "Unknown",
            "subject_id": c.subject_id,
            "class_name": cls.name if cls else "Unknown",
            "class_id": c.class_id,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        })

    return result


@router.delete("/content/{content_id}")
def delete_content(
    content_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    content = db.query(Content).filter(Content.id == content_id).first()
    if not content:
        raise HTTPException(status_code=404, detail="Content not found")
    if content.school_id != admin.school_id:
        raise HTTPException(status_code=403, detail="This content belongs to another school")

    db.delete(content)
    db.commit()
    return {"message": "Content deleted"}


@router.patch("/content/{content_id}/publish")
def toggle_publish(
    content_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    content = db.query(Content).filter(Content.id == content_id).first()
    if not content:
        raise HTTPException(status_code=404, detail="Content not found")
    if content.school_id != admin.school_id:
        raise HTTPException(status_code=403, detail="This content belongs to another school")

    content.is_published = not content.is_published
    db.commit()
    return {"message": f"Content {'published' if content.is_published else 'unpublished'}", "is_published": content.is_published}
