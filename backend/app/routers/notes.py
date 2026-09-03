from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import List, Optional

from app.database import get_db
from app.models.note import StudentNote
from app.models.subject import Subject
from app.utils.deps import get_current_student, get_student_subject_ids

router = APIRouter(prefix="/api/notes", tags=["notes"])


class CreateNoteRequest(BaseModel):
    title: str
    content: str = ""
    subject_id: Optional[int] = None


class UpdateNoteRequest(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    subject_id: Optional[int] = None


@router.get("/")
def list_notes(
    subject_id: Optional[int] = None,
    search: Optional[str] = None,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    query = db.query(StudentNote).filter(StudentNote.student_id == user.id)

    if subject_id:
        query = query.filter(StudentNote.subject_id == subject_id)
    if search:
        query = query.filter(
            StudentNote.title.ilike(f"%{search}%")
            | StudentNote.content.ilike(f"%{search}%")
        )

    notes = query.order_by(StudentNote.updated_at.desc()).all()

    return [
        {
            "id": n.id,
            "title": n.title,
            "content": n.content,
            "subject_id": n.subject_id,
            "subject_name": n.subject.name if n.subject else None,
            "created_at": n.created_at.isoformat() if n.created_at else None,
            "updated_at": n.updated_at.isoformat() if n.updated_at else None,
        }
        for n in notes
    ]


@router.post("/")
def create_note(
    req: CreateNoteRequest,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps

    if req.subject_id:
        subject_ids = get_student_subject_ids(student, db)
        if req.subject_id not in subject_ids:
            raise HTTPException(status_code=403, detail="Subject not available to you")

    note = StudentNote(
        student_id=user.id,
        subject_id=req.subject_id,
        title=req.title,
        content=req.content,
    )
    db.add(note)
    db.commit()
    db.refresh(note)

    return {
        "id": note.id,
        "title": note.title,
        "content": note.content,
        "subject_id": note.subject_id,
        "created_at": note.created_at.isoformat() if note.created_at else None,
    }


@router.get("/{note_id}")
def get_note(
    note_id: int,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    note = db.query(StudentNote).filter(
        StudentNote.id == note_id,
        StudentNote.student_id == user.id,
    ).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    return {
        "id": note.id,
        "title": note.title,
        "content": note.content,
        "subject_id": note.subject_id,
        "subject_name": note.subject.name if note.subject else None,
        "created_at": note.created_at.isoformat() if note.created_at else None,
        "updated_at": note.updated_at.isoformat() if note.updated_at else None,
    }


@router.put("/{note_id}")
def update_note(
    note_id: int,
    req: UpdateNoteRequest,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    note = db.query(StudentNote).filter(
        StudentNote.id == note_id,
        StudentNote.student_id == user.id,
    ).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    if req.title is not None:
        note.title = req.title
    if req.content is not None:
        note.content = req.content
    if req.subject_id is not None:
        subject_ids = get_student_subject_ids(student, db)
        if req.subject_id not in subject_ids:
            raise HTTPException(status_code=403, detail="Subject not available to you")
        note.subject_id = req.subject_id

    db.commit()
    db.refresh(note)

    return {
        "id": note.id,
        "title": note.title,
        "content": note.content,
        "subject_id": note.subject_id,
        "updated_at": note.updated_at.isoformat() if note.updated_at else None,
    }


@router.delete("/{note_id}")
def delete_note(
    note_id: int,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    note = db.query(StudentNote).filter(
        StudentNote.id == note_id,
        StudentNote.student_id == user.id,
    ).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    db.delete(note)
    db.commit()
    return {"message": "Note deleted"}
