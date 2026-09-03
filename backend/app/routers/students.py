from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from sqlalchemy import select
from typing import List
import pandas as pd
import io

from app.database import get_db
from app.models.user import User
from app.models.student import Student, student_subjects_table
from app.models.class_ import Class
from app.models.subject import Subject
from app.models.school import School
from app.models.content import Content
from app.models.cache import QuizResult
from app.models.session import ChatSession
from app.utils.auth import get_password_hash, generate_secure_password
from app.utils.types import StudentAdd, StudentAssignSubjects, StudentUpdate
from app.routers.auth import get_current_user
from app.utils.deps import require_class_access

router = APIRouter(prefix="/api/students", tags=["students"])


@router.get("/me/dashboard")
def get_my_dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Dashboard data for the logged-in student."""
    if user.role != "student":
        raise HTTPException(status_code=403, detail="This endpoint is for students only")

    student = db.query(Student).filter(Student.user_id == user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    class_obj = db.query(Class).filter(Class.id == student.class_id).first()

    # Subjects: assigned via join table, or all active subjects in their class
    assigned_ids = db.execute(
        select(student_subjects_table.c.subject_id).where(
            student_subjects_table.c.student_id == user.id
        )
    ).scalars().all()

    if assigned_ids:
        subjects = db.query(Subject).filter(
            Subject.id.in_(assigned_ids), Subject.is_active == True
        ).all()
    else:
        subjects = db.query(Subject).filter(
            Subject.class_id == student.class_id, Subject.is_active == True
        ).all()

    subject_map = {s.id: s for s in subjects}
    subject_ids = list(subject_map.keys())

    # Published content per subject
    subject_data = []
    for s in subjects:
        count = db.query(Content).filter(
            Content.subject_id == s.id,
            Content.is_published == True,
        ).count()
        subject_data.append({"id": s.id, "name": s.name, "content_count": count})

    # Recent published content across their subjects
    if subject_ids:
        recent = db.query(Content).filter(
            Content.subject_id.in_(subject_ids),
            Content.is_published == True,
        ).order_by(Content.created_at.desc()).limit(8).all()
    else:
        recent = []

    recent_content = [
        {
            "id": c.id,
            "title": c.title,
            "chapter_name": c.chapter_name,
            "file_type": c.file_type,
            "subject_name": subject_map[c.subject_id].name if c.subject_id in subject_map else "",
            "created_at": c.created_at.isoformat() if c.created_at else None,
        }
        for c in recent
    ]

    # Quiz stats
    quiz_results = db.query(QuizResult).filter(
        QuizResult.student_id == user.id
    ).order_by(QuizResult.created_at.desc()).all()

    total_quizzes = len(quiz_results)
    average_score = 0
    if quiz_results:
        average_score = round(
            sum(r.score / r.total * 100 for r in quiz_results) / total_quizzes, 2
        )

    recent_results = [
        {
            "subject_id": r.subject_id,
            "subject_name": subject_map[r.subject_id].name if r.subject_id in subject_map else "",
            "score": r.score,
            "total": r.total,
            "percentage": round(r.score / r.total * 100, 2),
            "date": r.created_at.isoformat() if r.created_at else None,
        }
        for r in quiz_results[:5]
    ]

    total_content = sum(sd["content_count"] for sd in subject_data)

    # Recent AI chat sessions
    recent_sessions = db.query(ChatSession).filter(
        ChatSession.student_id == user.id,
        ChatSession.is_active == True,
    ).order_by(ChatSession.updated_at.desc()).limit(5).all()

    recent_sessions_data = []
    for s in recent_sessions:
        subj = db.query(Subject).filter(Subject.id == s.subject_id).first()
        msg_count = len(s.messages) if s.messages else 0
        recent_sessions_data.append({
            "id": s.id,
            "title": s.title or f"Chat about {subj.name if subj else 'Unknown'}",
            "subject_id": s.subject_id,
            "subject_name": subj.name if subj else "Unknown",
            "message_count": msg_count,
            "updated_at": s.updated_at.isoformat() if s.updated_at else None,
        })

    total_sessions = db.query(ChatSession).filter(
        ChatSession.student_id == user.id,
        ChatSession.is_active == True,
    ).count()

    return {
        "student": {
            "full_name": user.full_name,
            "email": user.email,
            "roll_number": student.roll_number,
        },
        "class": {"id": class_obj.id, "name": class_obj.name} if class_obj else None,
        "subjects": subject_data,
        "recent_content": recent_content,
        "stats": {
            "total_subjects": len(subject_data),
            "total_content": total_content,
            "total_quizzes": total_quizzes,
            "average_score": average_score,
            "total_chat_sessions": total_sessions,
        },
        "recent_results": recent_results,
        "recent_sessions": recent_sessions_data,
    }


@router.post("/add-single")
def add_student(
    student_data: StudentAdd,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Add a single student to a class the user is authorized for."""
    roll = student_data.roll_no.strip()
    name = student_data.full_name.strip()
    if not roll or not name:
        raise HTTPException(status_code=400, detail="Full name and roll number are required")

    class_obj = require_class_access(student_data.class_id, current_user, db)

    school = db.query(School).filter(School.id == class_obj.school_id).first()

    # Check for duplicate roll number within the same school
    dup = db.query(Student).join(User, User.id == Student.user_id).filter(
        Student.roll_number == roll,
        User.school_id == class_obj.school_id,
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
        school_id=class_obj.school_id,
        is_verified=True,
        must_change_password=True,
    )
    db.add(new_user)
    db.flush()

    new_student = Student(
        user_id=new_user.id,
        class_id=student_data.class_id,
        school_id=class_obj.school_id,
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


@router.post("/bulk-upload")
async def bulk_upload_students(
    file: UploadFile = File(...),
    class_id: int = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Bulk upload students from Excel file into an authorized class."""
    if not class_id:
        raise HTTPException(status_code=400, detail="class_id is required")

    class_obj = require_class_access(class_id, current_user, db)

    # Read Excel file
    contents = await file.read()
    df = pd.read_excel(io.BytesIO(contents))

    # Validate columns
    if "full_name" not in df.columns or "roll_no" not in df.columns:
        raise HTTPException(status_code=400, detail="Excel must have 'full_name' and 'roll_no' columns")

    school = db.query(School).filter(School.id == class_obj.school_id).first()

    results = []
    errors = []

    for idx, row in df.iterrows():
        try:
            full_name = str(row["full_name"]).strip()
            roll_no = str(row["roll_no"]).strip()

            if not full_name or not roll_no:
                errors.append({"row": idx + 2, "error": "Missing name or roll number"})
                continue

            # Check for duplicate roll number within the school
            dup = db.query(Student).join(User, User.id == Student.user_id).filter(
                Student.roll_number == roll_no,
                User.school_id == class_obj.school_id,
                User.is_active == True,
            ).first()
            if dup:
                errors.append({"row": idx + 2, "error": f"Roll number {roll_no} already exists in this school"})
                continue

            email = f"{roll_no}@sch{school.code.lower()}.edu"

            existing = db.query(User).filter(User.email == email).first()
            if existing:
                errors.append({"row": idx + 2, "error": "Email already exists"})
                continue

            # Generate password
            initial_password = generate_secure_password(12)

            # Create user
            new_user = User(
                email=email,
                hashed_password=get_password_hash(initial_password),
                full_name=full_name,
                role="student",
                school_id=class_obj.school_id,
                is_verified=True,
                must_change_password=True,
            )
            db.add(new_user)
            db.flush()

            # Create student
            new_student = Student(
                user_id=new_user.id,
                class_id=class_id,
                school_id=class_obj.school_id,
                roll_number=roll_no,
            )
            db.add(new_student)
            db.flush()

            results.append({
                "name": full_name,
                "roll_no": roll_no,
                "email": email,
                "password": initial_password,
            })

        except Exception as e:
            errors.append({"row": idx + 2, "error": str(e)})

    db.commit()

    return {
        "message": f"Uploaded {len(results)} students",
        "success_count": len(results),
        "error_count": len(errors),
        "students": results,
        "errors": errors,
    }


@router.get("/class/{class_id}")
def get_class_students(
    class_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all students in a class the user is authorized for."""
    require_class_access(class_id, current_user, db)
    students = db.query(Student).filter(Student.class_id == class_id).all()

    result = []
    for student in students:
        user = db.query(User).filter(User.id == student.user_id, User.is_active == True).first()
        if user:
            result.append({
                "student_id": student.id,
                "user_id": user.id,
                "full_name": user.full_name,
                "email": user.email,
                "roll_number": student.roll_number,
                "must_change_password": user.must_change_password,
            })

    return result


@router.put("/{student_id}")
def update_student(
    student_id: int,
    student_data: StudentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Edit a student's name and roll number (only within an authorized class)."""
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    require_class_access(student.class_id, current_user, db)

    user = db.query(User).filter(User.id == student.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Student user not found")

    new_roll = student_data.roll_no.strip()
    user.full_name = student_data.full_name.strip()

    if new_roll != student.roll_number:
        class_obj = db.query(Class).filter(Class.id == student.class_id).first()
        school = db.query(School).filter(School.id == class_obj.school_id).first()

        dup = db.query(Student).join(User, User.id == Student.user_id).filter(
            Student.roll_number == new_roll,
            User.school_id == class_obj.school_id,
            User.is_active == True,
            User.id != user.id,
        ).first()
        if dup:
            dup_user = db.query(User).filter(User.id == dup.user_id).first()
            raise HTTPException(
                status_code=400,
                detail=f"Roll number {new_roll} is already assigned to {dup_user.full_name} in this school",
            )

        new_email = f"{new_roll}@sch{school.code.lower()}.edu"

        existing = db.query(User).filter(User.email == new_email, User.id != user.id).first()
        if existing:
            raise HTTPException(status_code=400, detail="Another student with this roll number already exists")

        user.email = new_email
        student.roll_number = new_roll
        student.school_id = class_obj.school_id

    db.commit()

    return {
        "message": "Student updated successfully",
        "student_id": student.id,
        "email": user.email,
    }


@router.delete("/{student_id}")
def remove_student(
    student_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Remove a student (deactivates their account) within an authorized class."""
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    require_class_access(student.class_id, current_user, db)

    user = db.query(User).filter(User.id == student.user_id).first()
    if user:
        user.is_active = False

    db.commit()
    return {"message": "Student removed successfully"}


@router.get("/credentials/{class_id}")
def get_class_credentials(
    class_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get student credentials for a class the user is authorized for."""
    require_class_access(class_id, current_user, db)
    students = db.query(Student).filter(Student.class_id == class_id).all()

    credentials = []
    for student in students:
        user = db.query(User).filter(User.id == student.user_id).first()
        credentials.append({
            "name": user.full_name,
            "roll_number": student.roll_number,
            "email": user.email,
            "must_change_password": user.must_change_password,
        })

    return credentials


@router.post("/{student_id}/assign-subjects")
def assign_subjects_to_student(
    student_id: int,
    assignment: StudentAssignSubjects,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Assign subjects to a student within an authorized class."""
    student = db.query(Student).filter(Student.user_id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    require_class_access(student.class_id, current_user, db)

    # Remove existing assignments
    db.execute(student_subjects_table.delete().where(
        student_subjects_table.c.student_id == student_id
    ))

    # Add new assignments
    for subject_id in assignment.subject_ids:
        subject = db.query(Subject).filter(Subject.id == subject_id).first()
        if not subject:
            continue

        db.execute(student_subjects_table.insert().values(
            student_id=student_id,
            subject_id=subject_id,
        ))

    db.commit()

    return {"message": f"Assigned {len(assignment.subject_ids)} subjects"}


@router.post("/{class_id}/apply-subjects-all")
def apply_subjects_to_all_students(
    class_id: int,
    assignment: StudentAssignSubjects,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Apply subject assignments to all students in an authorized class."""
    require_class_access(class_id, current_user, db)
    students = db.query(Student).filter(Student.class_id == class_id).all()

    count = 0
    for student in students:
        # Remove existing
        db.execute(student_subjects_table.delete().where(
            student_subjects_table.c.student_id == student.user_id
        ))

        # Add new
        for subject_id in assignment.subject_ids:
            db.execute(student_subjects_table.insert().values(
                student_id=student.user_id,
                subject_id=subject_id,
            ))
            count += 1

    db.commit()

    return {"message": f"Applied {len(assignment.subject_ids)} subjects to {len(students)} students"}
