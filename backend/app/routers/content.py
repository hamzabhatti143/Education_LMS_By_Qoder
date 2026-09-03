from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks, Form
from sqlalchemy.orm import Session
from typing import Optional
import os
import uuid

from app.database import get_db
from app.models.content import Content
from app.models.subject import Subject
from app.models.class_ import Class
from app.models.school import School
from app.models.user import User
from app.storage.file_storage import storage
from app.tools.pdf_extractor import extract_text_from_pdf
from app.tools.docx_extractor import extract_text_from_docx
from app.tools.image_ocr import extract_text_from_image
from app.tools.quiz_generator import QuizGenerator
from app.tools.summary_generator import SummaryGenerator
from app.vector.chroma_store import chroma_store
from app.config import settings
from app.routers.auth import get_current_user
from app.utils.deps import require_class_access

router = APIRouter(prefix="/api/content", tags=["content"])


def _require_content_access(content_id: int, user: User, db: Session) -> Content:
    """Fetch content and authorize via its parent class."""
    content = db.query(Content).filter(Content.id == content_id).first()
    if not content:
        raise HTTPException(status_code=404, detail="Content not found")
    require_class_access(content.class_id, user, db)
    return content


async def _process_content(content_id: int):
    """Background task to process uploaded content."""
    from app.database import SessionLocal
    db = SessionLocal()
    try:
        content = db.query(Content).filter(Content.id == content_id).first()
        if not content:
            return

        content.processing_status = "processing"
        db.commit()

        try:
            extracted_text = ""
            file_ext = content.file_type.lower()
            full_file_path = os.path.join(settings.UPLOAD_DIR, content.file_path)

            if file_ext in ["pdf"]:
                extracted_text = extract_text_from_pdf(full_file_path)
            elif file_ext in ["docx", "doc"]:
                extracted_text = extract_text_from_docx(full_file_path)
            elif file_ext in ["jpg", "jpeg", "png"]:
                extracted_text = extract_text_from_image(full_file_path)
            else:
                raise ValueError(f"Unsupported file type: {file_ext}")

            content.extracted_text = extracted_text
            content.is_processed = True
            content.processing_status = "done"
            db.commit()

            if not extracted_text.strip():
                content.processing_status = "failed"
                content.processing_error = "No text could be extracted from the file"
                db.commit()
                return

            # Cache warming runs in a separate transaction so its failure
            # doesn't discard the committed extracted_text.
            subject = db.query(Subject).filter(Subject.id == content.subject_id).first()
            collection_name = f"s{db.query(School).filter(School.id == content.school_id).first().code}_c{db.query(Class).filter(Class.id == content.class_id).first().name}_sub{subject.name}"
            collection_name = collection_name.lower().replace(" ", "_").replace("-", "_")
            await chroma_store.add_content(
                collection_name=collection_name,
                content_id=str(content.id),
                text=extracted_text,
                metadata={"chapter_name": content.chapter_name, "subject_name": subject.name},
            )

            try:
                from app.models.cache import QuizCache, SummaryCache
                quiz_gen = QuizGenerator()
                summary_gen = SummaryGenerator()

                questions = quiz_gen.generate_quiz(
                    text=extracted_text,
                    subject_name=subject.name,
                    chapter_name=content.chapter_name or content.title,
                )
                summary = summary_gen.generate_qa_summary(
                    text=extracted_text,
                    subject_name=subject.name,
                    chapter_name=content.chapter_name or content.title,
                )

                cache_db = SessionLocal()
                try:
                    existing_quiz = cache_db.query(QuizCache).filter(QuizCache.content_id == content.id).first()
                    if not existing_quiz:
                        cache_db.add(QuizCache(
                            content_id=content.id, subject_name=subject.name,
                            chapter_name=content.chapter_name, num_questions=len(questions),
                            questions=questions,
                        ))
                    existing_summary = cache_db.query(SummaryCache).filter(SummaryCache.content_id == content.id).first()
                    if not existing_summary:
                        cache_db.add(SummaryCache(
                            content_id=content.id, subject_name=subject.name,
                            chapter_name=content.chapter_name,
                            qa_pairs=summary.get("qa_pairs", []),
                            key_definitions=summary.get("key_definitions", []),
                            short_notes=summary.get("short_notes", []),
                        ))
                    cache_db.commit()
                except Exception:
                    cache_db.rollback()
                finally:
                    cache_db.close()
            except Exception:
                pass  # AI cache warming is optional

        except Exception as e:
            db.rollback()
            content = db.query(Content).filter(Content.id == content_id).first()
            content.processing_status = "failed"
            content.processing_error = str(e)
            db.commit()
    finally:
        db.close()


@router.post("/upload")
async def upload_content(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    title: str = Form(None),
    chapter_name: Optional[str] = Form(None),
    subject_id: int = Form(...),
    class_id: int = Form(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Upload content file and start background processing."""
    # Validate file extension
    allowed_extensions = ["pdf", "docx", "doc", "jpg", "jpeg", "png"]
    file_ext = file.filename.split(".")[-1].lower()

    if file_ext not in allowed_extensions:
        raise HTTPException(status_code=400, detail=f"Unsupported file type. Allowed: {', '.join(allowed_extensions)}")

    # Validate file size
    file_size = 0
    chunk_size = 1024 * 1024  # 1MB chunks
    max_size = settings.MAX_FILE_SIZE_MB * 1024 * 1024

    # Read file content
    file_content = await file.read()
    if len(file_content) > max_size:
        raise HTTPException(status_code=400, detail=f"File too large. Max size: {settings.MAX_FILE_SIZE_MB}MB")

    # Authorize the target class (teacher must own it) and verify the subject.
    class_obj = require_class_access(class_id, user, db)

    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    if subject.class_id != class_id:
        raise HTTPException(status_code=400, detail="Subject does not belong to this class")

    # Generate unique filename
    unique_filename = f"{uuid.uuid4()}.{file_ext}"
    folder = f"subjects/{subject_id}"

    # Save file via storage abstraction
    file_path = await storage.save_file(file_content, unique_filename, folder)

    # Create content record
    new_content = Content(
        title=title or file.filename,
        chapter_name=chapter_name,
        subject_id=subject_id,
        class_id=class_id,
        school_id=class_obj.school_id,
        file_type=file_ext,
        file_path=file_path,
        storage_provider=settings.STORAGE_PROVIDER,
        uploaded_by=user.id,
    )

    db.add(new_content)
    db.commit()
    db.refresh(new_content)

    # Enqueue background processing (runs after response with its own session)
    background_tasks.add_task(_process_content, new_content.id)

    return {
        "message": "File uploaded successfully. Processing in background.",
        "content_id": new_content.id,
        "processing_status": "pending",
    }


@router.get("/class/{class_id}")
def get_class_all_content(
    class_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Get all content for a class the user is authorized for."""
    require_class_access(class_id, user, db)
    contents = db.query(Content).filter(
        Content.class_id == class_id
    ).order_by(Content.created_at.desc()).all()

    result = []
    for c in contents:
        subject = db.query(Subject).filter(Subject.id == c.subject_id).first()
        result.append({
            "id": c.id,
            "title": c.title,
            "chapter_name": c.chapter_name,
            "file_type": c.file_type,
            "subject_id": c.subject_id,
            "subject_name": subject.name if subject else "Unknown",
            "is_published": c.is_published,
            "is_processed": c.is_processed,
            "processing_status": c.processing_status,
            "processing_error": c.processing_error,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        })

    return result


@router.delete("/{content_id}")
def delete_content(
    content_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Delete a content record within an authorized class."""
    content = _require_content_access(content_id, user, db)
    db.delete(content)
    db.commit()
    return {"message": "Content deleted successfully"}


@router.get("/{content_id}/status")
def get_content_status(
    content_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Get processing status of uploaded content."""
    content = _require_content_access(content_id, user, db)
    return {
        "content_id": content.id,
        "is_processed": content.is_processed,
        "processing_status": content.processing_status,
        "processing_error": content.processing_error,
    }


@router.patch("/{content_id}/publish")
def publish_content(
    content_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Toggle publish status of content within an authorized class."""
    content = _require_content_access(content_id, user, db)
    content.is_published = not content.is_published
    db.commit()

    return {
        "message": f"Content {'published' if content.is_published else 'unpublished'}",
        "is_published": content.is_published,
    }


@router.get("/class/{class_id}/subject/{subject_id}")
def get_class_subject_content(
    class_id: int,
    subject_id: int,
    published_only: bool = True,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Get all content for a class and subject the user is authorized for."""
    require_class_access(class_id, user, db)
    query = db.query(Content).filter(
        Content.class_id == class_id,
        Content.subject_id == subject_id,
    )

    if published_only:
        query = query.filter(Content.is_published == True)

    contents = query.order_by(Content.created_at.desc()).all()

    return contents
