from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func as sa_func
from typing import List, Optional

from app.database import get_db
from app.models.cache import QuizCache, QuizResult
from app.models.content import Content
from app.models.subject import Subject
from app.models.class_ import Class
from app.models.school import School
from app.utils.deps import get_current_student, get_student_subject_ids

router = APIRouter(prefix="/api/quiz", tags=["quiz"])


class SubmitQuizRequest(BaseModel):
    quiz_id: int
    answers: List[int]


@router.get("/available")
def get_available_quizzes(
    subject_id: Optional[int] = None,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    subject_ids = get_student_subject_ids(student, db)

    query = db.query(QuizCache).join(Content, QuizCache.content_id == Content.id).filter(
        Content.class_id == student.class_id,
        Content.is_published == True,
        QuizCache.num_questions > 0,
    )
    if subject_id:
        if subject_id not in subject_ids:
            raise HTTPException(status_code=403, detail="Subject not available to you")
        query = query.filter(Content.subject_id == subject_id)

    quizzes = query.order_by(QuizCache.created_at.desc()).all()

    results = []
    for q in quizzes:
        content = db.query(Content).filter(Content.id == q.content_id).first()
        subject = db.query(Subject).filter(Subject.id == content.subject_id).first() if content else None

        latest_attempt = db.query(QuizResult).filter(
            QuizResult.student_id == user.id,
            QuizResult.content_id == q.content_id,
        ).order_by(QuizResult.created_at.desc()).first()

        attempts_count = db.query(QuizResult).filter(
            QuizResult.student_id == user.id,
            QuizResult.content_id == q.content_id,
        ).count()

        results.append({
            "id": q.id,
            "content_id": q.content_id,
            "title": content.title if content else "Unknown",
            "chapter_name": q.chapter_name,
            "subject_id": content.subject_id if content else None,
            "subject_name": subject.name if subject else "Unknown",
            "num_questions": q.num_questions,
            "taken": latest_attempt is not None,
            "attempts_count": attempts_count,
            "best_score": latest_attempt.score if latest_attempt else None,
            "best_total": latest_attempt.total if latest_attempt else None,
            "best_percentage": round(latest_attempt.score / latest_attempt.total * 100, 1) if latest_attempt and latest_attempt.total > 0 else None,
            "created_at": q.created_at.isoformat() if q.created_at else None,
        })

    return results


@router.get("/history")
def quiz_history(
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    results = db.query(QuizResult).filter(
        QuizResult.student_id == user.id,
    ).order_by(QuizResult.created_at.desc()).limit(50).all()

    if not results:
        return []

    subject_ids = list(set(r.subject_id for r in results if r.subject_id))
    content_ids = list(set(r.content_id for r in results if r.content_id))

    subjects = {s.id: s.name for s in db.query(Subject).filter(Subject.id.in_(subject_ids)).all()} if subject_ids else {}
    contents = {c.id: c for c in db.query(Content).filter(Content.id.in_(content_ids)).all()} if content_ids else {}

    return [
        {
            "id": r.id,
            "subject_id": r.subject_id,
            "subject_name": subjects.get(r.subject_id, "Unknown"),
            "content_id": r.content_id,
            "title": contents[r.content_id].title if r.content_id in contents else "Unknown",
            "chapter_name": next((qc.chapter_name for qc in db.query(QuizCache).filter(QuizCache.content_id == r.content_id).all()), None) if r.content_id else None,
            "score": r.score,
            "total": r.total,
            "percentage": round(r.score / r.total * 100, 1) if r.total > 0 else 0,
            "passed": (r.score / r.total * 100) >= 50 if r.total > 0 else False,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in results
    ]


@router.get("/results/{attempt_id}")
def get_result(
    attempt_id: int,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    result = db.query(QuizResult).filter(
        QuizResult.id == attempt_id,
        QuizResult.student_id == user.id,
    ).first()
    if not result:
        raise HTTPException(status_code=404, detail="Result not found")

    subject = db.query(Subject).filter(Subject.id == result.subject_id).first()
    content = db.query(Content).filter(Content.id == result.content_id).first()
    percentage = round(result.score / result.total * 100, 1) if result.total > 0 else 0

    return {
        "id": result.id,
        "subject_id": result.subject_id,
        "subject_name": subject.name if subject else "Unknown",
        "content_id": result.content_id,
        "title": content.title if content else "Unknown",
        "score": result.score,
        "total": result.total,
        "percentage": percentage,
        "passed": percentage >= 50,
        "weak_topics": result.weak_topics,
        "answers": result.answers,
        "created_at": result.created_at.isoformat() if result.created_at else None,
    }


@router.get("/{quiz_id}")
def get_quiz(
    quiz_id: int,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    quiz = db.query(QuizCache).filter(QuizCache.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    content = db.query(Content).filter(Content.id == quiz.content_id).first()
    if not content or content.class_id != student.class_id:
        raise HTTPException(status_code=403, detail="Quiz not available to you")

    subject = db.query(Subject).filter(Subject.id == content.subject_id).first()

    questions = []
    for i, q in enumerate(quiz.questions or []):
        questions.append({
            "index": i,
            "question": q.get("question", ""),
            "options": q.get("options", []),
        })

    return {
        "id": quiz.id,
        "content_id": quiz.content_id,
        "title": content.title,
        "chapter_name": quiz.chapter_name,
        "subject_name": subject.name if subject else "Unknown",
        "num_questions": quiz.num_questions,
        "questions": questions,
    }


@router.post("/submit")
def submit_quiz(
    req: SubmitQuizRequest,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    quiz = db.query(QuizCache).filter(QuizCache.id == req.quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    content = db.query(Content).filter(Content.id == quiz.content_id).first()
    if not content or content.class_id != student.class_id:
        raise HTTPException(status_code=403, detail="Quiz not available to you")

    class_obj = db.query(Class).filter(Class.id == student.class_id).first()

    correct = 0
    total = len(quiz.questions or [])
    answers_detail = []
    weak_topics = []

    for i, q in enumerate(quiz.questions or []):
        selected = req.answers[i] if i < len(req.answers) else -1
        is_correct = selected == q.get("correct_answer", -1)
        if is_correct:
            correct += 1
        else:
            topic = q.get("topic", q.get("question", "")[:80])
            if topic not in weak_topics:
                weak_topics.append(topic)

        answers_detail.append({
            "question_index": i,
            "question": q.get("question", ""),
            "selected": selected,
            "correct": q.get("correct_answer", 0),
            "is_correct": is_correct,
            "explanation": q.get("explanation", ""),
            "options": q.get("options", []),
        })

    result = QuizResult(
        student_id=user.id,
        subject_id=content.subject_id,
        class_id=class_obj.id,
        school_id=class_obj.school_id,
        content_id=quiz.content_id,
        score=correct,
        total=total,
        weak_topics=weak_topics[:10],
        answers=answers_detail,
    )
    db.add(result)
    db.commit()
    db.refresh(result)

    percentage = round(correct / total * 100, 1) if total > 0 else 0

    return {
        "attempt_id": result.id,
        "score": correct,
        "total": total,
        "percentage": percentage,
        "passed": percentage >= 50,
        "answers": answers_detail,
        "created_at": result.created_at.isoformat() if result.created_at else None,
    }
