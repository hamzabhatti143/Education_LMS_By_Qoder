from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models.cache import QuizResult, QuizCache
from app.models.content import Content
from app.models.subject import Subject
from app.models.session import ChatSession
from app.utils.deps import get_current_student, get_student_subject_ids

router = APIRouter(prefix="/api/progress", tags=["progress"])


@router.get("/me/overview")
def get_progress_overview(
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    subject_ids = get_student_subject_ids(student, db)

    total_quizzes = db.query(QuizResult).filter(QuizResult.student_id == user.id).count()
    avg_score = 0
    if total_quizzes > 0:
        results = db.query(QuizResult).filter(QuizResult.student_id == user.id).all()
        avg_score = round(
            sum(r.score / r.total * 100 for r in results if r.total > 0) / len(results), 2
        )

    total_sessions = db.query(ChatSession).filter(
        ChatSession.student_id == user.id,
        ChatSession.is_active == True,
    ).count()

    total_content = db.query(Content).filter(
        Content.class_id == student.class_id,
        Content.is_published == True,
    ).count()

    subject_progress = []
    for sid in subject_ids:
        subject = db.query(Subject).filter(Subject.id == sid).first()
        if not subject:
            continue

        s_quizzes = db.query(QuizResult).filter(
            QuizResult.student_id == user.id,
            QuizResult.subject_id == sid,
        ).all()

        s_avg = 0
        if s_quizzes:
            s_avg = round(
                sum(r.score / r.total * 100 for r in s_quizzes if r.total > 0) / len(s_quizzes), 2
            )

        s_content = db.query(Content).filter(
            Content.subject_id == sid,
            Content.is_published == True,
        ).count()

        s_sessions = db.query(ChatSession).filter(
            ChatSession.student_id == user.id,
            ChatSession.subject_id == sid,
            ChatSession.is_active == True,
        ).count()

        subject_progress.append({
            "subject_id": sid,
            "subject_name": subject.name,
            "quizzes_taken": len(s_quizzes),
            "average_score": s_avg,
            "content_count": s_content,
            "chat_sessions": s_sessions,
        })

    return {
        "total_quizzes": total_quizzes,
        "average_score": avg_score,
        "total_chat_sessions": total_sessions,
        "total_content": total_content,
        "subject_progress": subject_progress,
    }


@router.get("/me/subject/{subject_id}")
def get_subject_progress(
    subject_id: int,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    subject_ids = get_student_subject_ids(student, db)
    if subject_id not in subject_ids:
        raise HTTPException(status_code=403, detail="Subject not available to you")

    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    quizzes = db.query(QuizResult).filter(
        QuizResult.student_id == user.id,
        QuizResult.subject_id == subject_id,
    ).order_by(QuizResult.created_at.desc()).all()

    quiz_history = [
        {
            "id": r.id,
            "content_id": r.content_id,
            "score": r.score,
            "total": r.total,
            "percentage": round(r.score / r.total * 100, 2) if r.total > 0 else 0,
            "weak_topics": r.weak_topics,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in quizzes
    ]

    avg_score = 0
    if quizzes:
        avg_score = round(
            sum(r.score / r.total * 100 for r in quizzes if r.total > 0) / len(quizzes), 2
        )

    all_weak = []
    for r in quizzes:
        if r.weak_topics:
            all_weak.extend(r.weak_topics)

    from collections import Counter
    weak_counts = Counter(all_weak).most_common(10)

    content_count = db.query(Content).filter(
        Content.subject_id == subject_id,
        Content.is_published == True,
    ).count()

    sessions = db.query(ChatSession).filter(
        ChatSession.student_id == user.id,
        ChatSession.subject_id == subject_id,
        ChatSession.is_active == True,
    ).count()

    return {
        "subject_id": subject_id,
        "subject_name": subject.name,
        "quizzes_taken": len(quizzes),
        "average_score": avg_score,
        "content_count": content_count,
        "chat_sessions": sessions,
        "quiz_history": quiz_history,
        "weak_topics": [{"topic": t, "count": c} for t, c in weak_counts],
    }
