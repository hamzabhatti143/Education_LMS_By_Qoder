from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from app.database import get_db
from app.models.session import ChatSession
from app.models.content import Content
from app.models.subject import Subject
from app.models.class_ import Class
from app.models.school import School
from app.models.user import User
from app.models.student import Student
from app.utils.deps import get_current_student, get_student_subject_ids
from app.agents.tutor_agent import TutorAgent

router = APIRouter(prefix="/api/chat", tags=["chat"])


class CreateSessionRequest(BaseModel):
    subject_id: int


class SendMessageRequest(BaseModel):
    message: str
    session_id: Optional[int] = None
    subject_id: int


class RenameSessionRequest(BaseModel):
    title: str


def _get_subject_context(db: Session, subject_id: int) -> str:
    """Build context text from published content for a subject."""
    contents = db.query(Content).filter(
        Content.subject_id == subject_id,
        Content.is_published == True,
        Content.extracted_text.isnot(None),
        Content.extracted_text != "",
    ).order_by(Content.created_at.desc()).limit(5).all()

    parts = []
    for c in contents:
        heading = f"[{c.chapter_name or c.title}]"
        parts.append(f"{heading}\n{c.extracted_text}")
    return "\n\n---\n\n".join(parts)


@router.get("/sessions")
def list_sessions(
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    sessions = db.query(ChatSession).filter(
        ChatSession.student_id == user.id,
        ChatSession.is_active == True,
    ).order_by(ChatSession.updated_at.desc()).all()

    return [
        {
            "id": s.id,
            "title": s.title or f"Chat about {db.query(Subject).filter(Subject.id == s.subject_id).first().name if db.query(Subject).filter(Subject.id == s.subject_id).first() else 'Unknown'}",
            "subject_id": s.subject_id,
            "subject_name": db.query(Subject).filter(Subject.id == s.subject_id).first().name if db.query(Subject).filter(Subject.id == s.subject_id).first() else "Unknown",
            "message_count": len(s.messages) if s.messages else 0,
            "created_at": s.created_at.isoformat() if s.created_at else None,
            "updated_at": s.updated_at.isoformat() if s.updated_at else None,
        }
        for s in sessions
    ]


@router.post("/session/new")
def create_chat_session(
    req: CreateSessionRequest,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    subject_ids = get_student_subject_ids(student, db)
    if req.subject_id not in subject_ids:
        raise HTTPException(status_code=403, detail="Subject not available to you")

    subject = db.query(Subject).filter(Subject.id == req.subject_id).first()
    class_obj = db.query(Class).filter(Class.id == student.class_id).first()

    session = ChatSession(
        student_id=user.id,
        subject_id=req.subject_id,
        class_id=class_obj.id,
        school_id=class_obj.school_id,
        title=f"New chat - {subject.name}",
        messages=[],
        current_topic=None,
        topics_covered=[],
        is_active=True,
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    return {"session_id": session.id, "title": session.title}


@router.get("/session/{session_id}")
def get_chat_session(
    session_id: int,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    session = db.query(ChatSession).filter(
        ChatSession.id == session_id,
        ChatSession.student_id == user.id,
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    return {
        "id": session.id,
        "title": session.title,
        "subject_id": session.subject_id,
        "messages": session.messages or [],
        "current_topic": session.current_topic,
        "topics_covered": session.topics_covered or [],
        "created_at": session.created_at.isoformat() if session.created_at else None,
        "updated_at": session.updated_at.isoformat() if session.updated_at else None,
    }


@router.patch("/session/{session_id}/rename")
def rename_session(
    session_id: int,
    req: RenameSessionRequest,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    session = db.query(ChatSession).filter(
        ChatSession.id == session_id,
        ChatSession.student_id == user.id,
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    session.title = req.title
    db.commit()
    return {"message": "Session renamed", "title": session.title}


@router.delete("/session/{session_id}")
def delete_session(
    session_id: int,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    session = db.query(ChatSession).filter(
        ChatSession.id == session_id,
        ChatSession.student_id == user.id,
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    session.is_active = False
    db.commit()
    return {"message": "Session deleted"}


@router.post("/message")
async def send_message(
    req: SendMessageRequest,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    subject_ids = get_student_subject_ids(student, db)
    if req.subject_id not in subject_ids:
        raise HTTPException(status_code=403, detail="Subject not available to you")

    session = None
    if req.session_id:
        session = db.query(ChatSession).filter(
            ChatSession.id == req.session_id,
            ChatSession.student_id == user.id,
            ChatSession.is_active == True,
        ).first()
        if not session:
            raise HTTPException(status_code=404, detail="Session not found or inactive")

    if not session:
        subject = db.query(Subject).filter(Subject.id == req.subject_id).first()
        class_obj = db.query(Class).filter(Class.id == student.class_id).first()
        session = ChatSession(
            student_id=user.id,
            subject_id=req.subject_id,
            class_id=class_obj.id,
            school_id=class_obj.school_id,
            title=req.message[:60],
            messages=[],
            current_topic=None,
            topics_covered=[],
            is_active=True,
        )
        db.add(session)
        db.commit()
        db.refresh(session)

    subject = db.query(Subject).filter(Subject.id == req.subject_id).first()

    user_message = {
        "role": "user",
        "content": req.message,
        "timestamp": datetime.now().isoformat(),
    }
    session.messages.append(user_message)
    db.commit()

    context_text = _get_subject_context(db, req.subject_id)
    tutor = TutorAgent()

    response_text = tutor.chat(
        messages=session.messages,
        context_text=context_text,
        subject_name=subject.name if subject else "Unknown",
        topics_covered=session.topics_covered,
    )

    assistant_message = {
        "role": "assistant",
        "content": response_text,
        "timestamp": datetime.now().isoformat(),
    }
    session.messages.append(assistant_message)
    session.updated_at = datetime.now()
    db.commit()

    return {
        "response": response_text,
        "session_id": session.id,
        "title": session.title,
    }
