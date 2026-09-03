from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timedelta

from app.database import get_db
from app.models.user import User
from app.models.class_ import Class
from app.models.subject import Subject
from app.models.student import Student
from app.models.content import Content
from app.models.cache import QuizResult
from app.routers.auth import get_current_user
from app.utils.deps import get_current_teacher, authorize_teacher_scope

router = APIRouter(prefix="/api/teachers", tags=["teachers"])


def _class_summary(cls: Class, db: Session) -> dict:
    """Build a class card payload with student/subject counts."""
    student_count = db.query(Student).filter(Student.class_id == cls.id).count()
    subject_count = db.query(Subject).filter(
        Subject.class_id == cls.id, Subject.is_active == True
    ).count()
    return {
        "id": cls.id,
        "name": cls.name,
        "student_count": student_count,
        "subject_count": subject_count,
    }


# ─── Self-scoped endpoints (identity from JWT — never trust a client teacherId) ──
# NOTE: these must be declared BEFORE the "/{teacher_id}/..." routes, otherwise
# a request to "/me/classes" would be captured by "/{teacher_id}/classes" and
# fail integer validation on "me".

@router.get("/me/dashboard")
def get_my_dashboard(
    teacher: User = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    """Dashboard overview for the authenticated teacher — profile, stats and own classes."""
    classes = db.query(Class).filter(
        Class.teacher_id == teacher.id,
        Class.is_active == True,
    ).all()
    class_ids = [c.id for c in classes]

    total_students = db.query(Student).filter(Student.class_id.in_(class_ids)).count() if class_ids else 0
    total_subjects = db.query(Subject).filter(
        Subject.class_id.in_(class_ids), Subject.is_active == True
    ).count() if class_ids else 0
    total_content = db.query(Content).filter(Content.class_id.in_(class_ids)).count() if class_ids else 0

    recent_quizzes = db.query(QuizResult).filter(
        QuizResult.class_id.in_(class_ids),
        QuizResult.created_at >= datetime.now() - timedelta(days=7),
    ).all() if class_ids else []

    avg_score = 0
    if recent_quizzes:
        avg_score = sum(qr.score / qr.total * 100 for qr in recent_quizzes) / len(recent_quizzes)

    return {
        "teacher": {
            "id": teacher.id,
            "full_name": teacher.full_name,
            "email": teacher.email,
            "school_id": teacher.school_id,
        },
        "stats": {
            "total_classes": len(classes),
            "total_students": total_students,
            "total_subjects": total_subjects,
            "total_content": total_content,
            "recent_quiz_attempts": len(recent_quizzes),
            "average_score_last_week": round(avg_score, 2),
        },
        "classes": [_class_summary(c, db) for c in classes],
    }


@router.get("/me/classes")
def get_my_classes(
    teacher: User = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    """All active classes taught by the authenticated teacher."""
    classes = db.query(Class).filter(
        Class.teacher_id == teacher.id,
        Class.is_active == True,
    ).all()
    return [_class_summary(c, db) for c in classes]


@router.get("/me/subjects")
def get_my_subjects(
    teacher: User = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    """All active subjects across the authenticated teacher's classes."""
    class_ids = [
        c.id for c in db.query(Class).filter(
            Class.teacher_id == teacher.id, Class.is_active == True
        ).all()
    ]
    if not class_ids:
        return []
    return db.query(Subject).filter(
        Subject.class_id.in_(class_ids),
        Subject.is_active == True,
    ).all()


@router.get("/{teacher_id}/classes")
def get_teacher_classes(
    teacher_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all classes taught by a teacher."""
    authorize_teacher_scope(teacher_id, current_user, db)
    teacher = db.query(User).filter(User.id == teacher_id).first()
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher not found")

    classes = db.query(Class).filter(
        Class.teacher_id == teacher_id,
        Class.is_active == True
    ).all()

    return classes


@router.get("/{teacher_id}/subjects")
def get_teacher_subjects(
    teacher_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all subjects for classes taught by a teacher."""
    authorize_teacher_scope(teacher_id, current_user, db)
    classes = db.query(Class).filter(
        Class.teacher_id == teacher_id,
        Class.is_active == True
    ).all()

    class_ids = [c.id for c in classes]
    if not class_ids:
        return []
    subjects = db.query(Subject).filter(
        Subject.class_id.in_(class_ids),
        Subject.is_active == True
    ).all()

    return subjects


@router.get("/{teacher_id}/analytics")
def get_teacher_analytics(
    teacher_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get analytics data for a teacher."""
    authorize_teacher_scope(teacher_id, current_user, db)

    # Get teacher's classes
    classes = db.query(Class).filter(
        Class.teacher_id == teacher_id,
        Class.is_active == True
    ).all()

    class_ids = [c.id for c in classes]

    # Total students
    total_students = db.query(Student).filter(Student.class_id.in_(class_ids)).count()

    # Total content uploaded
    total_content = db.query(Content).filter(Content.class_id.in_(class_ids)).count()

    # Average quiz scores by subject
    subjects = db.query(Subject).filter(Subject.class_id.in_(class_ids)).all()
    subject_scores = []

    for subject in subjects:
        results = db.query(QuizResult).filter(QuizResult.subject_id == subject.id).all()
        if results:
            avg_score = sum(r.score / r.total * 100 for r in results) / len(results)
            subject_scores.append({
                "subject_id": subject.id,
                "subject_name": subject.name,
                "average_score": round(avg_score, 2),
                "total_attempts": len(results),
            })

    return {
        "total_classes": len(classes),
        "total_students": total_students,
        "total_content": total_content,
        "subject_performance": subject_scores,
    }
