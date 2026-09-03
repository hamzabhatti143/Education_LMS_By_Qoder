from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional

from app.database import get_db
from app.models.content import Content
from app.models.cache import SummaryCache
from app.models.subject import Subject
from app.utils.deps import get_current_student, get_student_subject_ids

router = APIRouter(prefix="/api/materials", tags=["materials"])


@router.get("/student")
def get_student_materials(
    subject_id: Optional[int] = None,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    subject_ids = get_student_subject_ids(student, db)

    query = db.query(Content).filter(
        Content.class_id == student.class_id,
        Content.is_published == True,
    )
    if subject_id:
        if subject_id not in subject_ids:
            raise HTTPException(status_code=403, detail="Subject not available to you")
        query = query.filter(Content.subject_id == subject_id)

    contents = query.order_by(Content.created_at.desc()).all()

    results = []
    for c in contents:
        subject = db.query(Subject).filter(Subject.id == c.subject_id).first()
        summary = db.query(SummaryCache).filter(SummaryCache.content_id == c.id).first()

        results.append({
            "id": c.id,
            "title": c.title,
            "chapter_name": c.chapter_name,
            "subject_id": c.subject_id,
            "subject_name": subject.name if subject else "Unknown",
            "file_type": c.file_type,
            "has_summary": summary is not None,
            "qa_count": len(summary.qa_pairs) if summary and summary.qa_pairs else 0,
            "definitions_count": len(summary.key_definitions) if summary and summary.key_definitions else 0,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        })

    return results


@router.get("/{content_id}")
def get_material_detail(
    content_id: int,
    deps=Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user, student = deps
    content = db.query(Content).filter(Content.id == content_id).first()
    if not content or not content.is_published:
        raise HTTPException(status_code=404, detail="Material not found")
    if content.class_id != student.class_id:
        raise HTTPException(status_code=403, detail="Material not available to you")

    subject = db.query(Subject).filter(Subject.id == content.subject_id).first()
    summary = db.query(SummaryCache).filter(SummaryCache.content_id == content.id).first()

    return {
        "id": content.id,
        "title": content.title,
        "chapter_name": content.chapter_name,
        "subject_id": content.subject_id,
        "subject_name": subject.name if subject else "Unknown",
        "file_type": content.file_type,
        "extracted_text": content.extracted_text or "",
        "summary": {
            "qa_pairs": summary.qa_pairs if summary and summary.qa_pairs else [],
            "key_definitions": summary.key_definitions if summary and summary.key_definitions else [],
            "short_notes": summary.short_notes if summary and summary.short_notes else [],
        } if summary else None,
        "created_at": content.created_at.isoformat() if content.created_at else None,
    }
