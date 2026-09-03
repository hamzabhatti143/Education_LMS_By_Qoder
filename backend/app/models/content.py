from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class Content(Base):
    __tablename__ = "contents"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    chapter_name = Column(String(255))
    subject_id = Column(Integer, ForeignKey("subjects.id"), nullable=False)
    class_id = Column(Integer, ForeignKey("classes.id"), nullable=False)
    school_id = Column(Integer, ForeignKey("schools.id"), nullable=False)
    file_type = Column(String(50), nullable=False)
    file_path = Column(String(500), nullable=False)
    storage_provider = Column(String(20), default="local")
    extracted_text = Column(Text)
    is_published = Column(Boolean, default=False)
    is_processed = Column(Boolean, default=False)
    processing_status = Column(String(20), default="pending")
    processing_error = Column(Text, nullable=True)
    uploaded_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    subject = relationship("Subject", back_populates="contents")
    class_ = relationship("Class", backref="contents")
    school = relationship("School", backref="contents")
    uploaded_by_user = relationship("User", back_populates="uploaded_contents")
    quiz_cache = relationship("QuizCache", back_populates="content", uselist=False)
    summary_cache = relationship("SummaryCache", back_populates="content", uselist=False)
