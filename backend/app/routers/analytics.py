from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timedelta

from app.database import get_db
from app.models.user import User
from app.models.student import Student
from app.models.class_ import Class
from app.models.subject import Subject
from app.models.cache import QuizResult
from app.models.content import Content
from app.routers.auth import get_current_user
from app.utils.deps import authorize_teacher_scope

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/teacher/{teacher_id}/dashboard")
def get_teacher_dashboard(
    teacher_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get teacher dashboard overview."""
    authorize_teacher_scope(teacher_id, current_user, db)
    # Get teacher's classes
    classes = db.query(Class).filter(
        Class.teacher_id == teacher_id,
        Class.is_active == True,
    ).all()

    class_ids = [c.id for c in classes]

    # Total students
    total_students = db.query(Student).filter(Student.class_id.in_(class_ids)).count()

    # Total content uploaded
    total_content = db.query(Content).filter(Content.class_id.in_(class_ids)).count()

    # Recent quiz results
    recent_quizzes = db.query(QuizResult).filter(
        QuizResult.class_id.in_(class_ids),
        QuizResult.created_at >= datetime.now() - timedelta(days=7),
    ).all()

    avg_score = 0
    if recent_quizzes:
        avg_score = sum(qr.score / qr.total * 100 for qr in recent_quizzes) / len(recent_quizzes)

    return {
        "total_classes": len(classes),
        "total_students": total_students,
        "total_content": total_content,
        "recent_quiz_attempts": len(recent_quizzes),
        "average_score_last_week": round(avg_score, 2),
    }


@router.get("/class/{class_id}/analytics")
def get_class_analytics(
    class_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get analytics for a specific class."""
    class_obj = db.query(Class).filter(Class.id == class_id).first()
    if not class_obj:
        raise HTTPException(status_code=404, detail="Class not found")

    # A teacher may only view their own class; an admin only within their school.
    if current_user.role == "teacher":
        if class_obj.teacher_id != current_user.id:
            raise HTTPException(status_code=403, detail="This class belongs to another teacher")
    elif current_user.role == "super_admin":
        if class_obj.school_id != current_user.school_id:
            raise HTTPException(status_code=403, detail="This class belongs to another school")
    else:
        raise HTTPException(status_code=403, detail="Not authorized to access class analytics")

    # Get subjects
    subjects = db.query(Subject).filter(
        Subject.class_id == class_id,
        Subject.is_active == True,
    ).all()

    # Average score by subject
    subject_performance = []
    for subject in subjects:
        results = db.query(QuizResult).filter(QuizResult.subject_id == subject.id).all()
        if results:
            avg_score = sum(r.score / r.total * 100 for r in results) / len(results)
            subject_performance.append({
                "subject_id": subject.id,
                "subject_name": subject.name,
                "average_score": round(avg_score, 2),
                "total_attempts": len(results),
            })

    return {
        "class_name": class_obj.name,
        "subject_performance": subject_performance,
    }


@router.get("/student/{student_id}/progress")
def get_student_progress(
    student_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get student progress and performance."""
    student_profile = db.query(Student).filter(Student.user_id == student_id).first()
    if not student_profile:
        raise HTTPException(status_code=404, detail="Student not found")

    # A student may view only their own progress; a teacher only their own
    # class's students; an admin only within their own school.
    if current_user.role == "student":
        if current_user.id != student_id:
            raise HTTPException(status_code=403, detail="You can only view your own progress")
    elif current_user.role == "teacher":
        cls = db.query(Class).filter(Class.id == student_profile.class_id).first()
        if not cls or cls.teacher_id != current_user.id:
            raise HTTPException(status_code=403, detail="This student is not in your class")
    elif current_user.role == "super_admin":
        if student_profile.school_id != current_user.school_id:
            raise HTTPException(status_code=403, detail="This student belongs to another school")
    else:
        raise HTTPException(status_code=403, detail="Not authorized")

    user = db.query(User).filter(User.id == student_id).first()

    # Get enrolled subjects
    from app.models.student import student_subjects_table
    from sqlalchemy import select
    assignments = db.execute(
        select(student_subjects_table).where(
            student_subjects_table.c.student_id == student_id
        )
    ).all()

    subject_ids = [a.subject_id for a in assignments]

    # Quiz history
    quiz_results = db.query(QuizResult).filter(
        QuizResult.student_id == student_id,
        QuizResult.subject_id.in_(subject_ids),
    ).order_by(QuizResult.created_at.desc()).limit(20).all()

    # Calculate overall stats
    total_quizzes = len(quiz_results)
    avg_score = 0
    if quiz_results:
        avg_score = sum(r.score / r.total * 100 for r in quiz_results) / total_quizzes

    # Weak topics (topics where student scored below 60%)
    weak_topics = set()
    for result in quiz_results:
        if result.score / result.total < 0.6:
            weak_topics.update(result.weak_topics or [])

    # Topics covered via chat sessions
    from app.models.session import ChatSession
    sessions = db.query(ChatSession).filter(
        ChatSession.student_id == student_id,
        ChatSession.is_active == True,
    ).all()

    topics_covered = set()
    for session in sessions:
        if session.topics_covered:
            topics_covered.update(session.topics_covered)

    return {
        "student_name": user.full_name,
        "roll_number": student_profile.roll_number,
        "total_quizzes": total_quizzes,
        "average_score": round(avg_score, 2),
        "weak_topics": list(weak_topics),
        "topics_covered": list(topics_covered),
        "recent_results": [
            {
                "subject_id": qr.subject_id,
                "score": qr.score,
                "total": qr.total,
                "percentage": round(qr.score / qr.total * 100, 2),
                "date": qr.created_at.isoformat(),
            }
            for qr in quiz_results[:10]
        ],
    }


@router.post("/quiz-result")
def submit_quiz_result(
    student_id: int,
    subject_id: int,
    score: int,
    total: int,
    weak_topics: List[str],
    db: Session = Depends(get_db),
):
    """Submit quiz result for tracking."""
    student_profile = db.query(Student).filter(Student.user_id == student_id).first()
    if not student_profile:
        raise HTTPException(status_code=404, detail="Student not found")

    new_result = QuizResult(
        student_id=student_id,
        subject_id=subject_id,
        class_id=student_profile.class_id,
        school_id=db.query(Class).filter(Class.id == student_profile.class_id).first().school_id,
        score=score,
        total=total,
        weak_topics=weak_topics,
    )

    db.add(new_result)
    db.commit()

    return {"message": "Quiz result recorded"}
