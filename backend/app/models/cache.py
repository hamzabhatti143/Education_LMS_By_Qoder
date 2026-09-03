from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.ext.mutable import MutableList
from app.database import Base


class QuizResult(Base):
    __tablename__ = "quiz_results"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    subject_id = Column(Integer, ForeignKey("subjects.id"), nullable=False)
    class_id = Column(Integer, ForeignKey("classes.id"), nullable=False)
    school_id = Column(Integer, ForeignKey("schools.id"), nullable=False)
    content_id = Column(Integer, ForeignKey("contents.id"), nullable=True)
    score = Column(Integer, nullable=False)
    total = Column(Integer, nullable=False)
    weak_topics = Column(MutableList.as_mutable(JSON), default=list)
    answers = Column(MutableList.as_mutable(JSON), default=list)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    student = relationship("User", back_populates="quiz_results")


class QuizCache(Base):
    __tablename__ = "quiz_cache"

    id = Column(Integer, primary_key=True, index=True)
    content_id = Column(Integer, ForeignKey("contents.id"), unique=True, nullable=False)
    subject_name = Column(String(255))
    chapter_name = Column(String(255))
    num_questions = Column(Integer, default=10)
    questions = Column(JSON)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    content = relationship("Content", back_populates="quiz_cache")


class SummaryCache(Base):
    __tablename__ = "summary_cache"

    id = Column(Integer, primary_key=True, index=True)
    content_id = Column(Integer, ForeignKey("contents.id"), unique=True, nullable=False)
    subject_name = Column(String(255))
    chapter_name = Column(String(255))
    qa_pairs = Column(JSON)
    key_definitions = Column(JSON)
    short_notes = Column(JSON)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    content = relationship("Content", back_populates="summary_cache")
