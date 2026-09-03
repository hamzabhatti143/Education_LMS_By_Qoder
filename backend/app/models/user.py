from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(String(50), nullable=False)  # super_admin | teacher | student
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)
    school_id = Column(Integer, ForeignKey("schools.id"), nullable=True)
    must_change_password = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    classes_taught = relationship("Class", back_populates="teacher")
    uploaded_contents = relationship("Content", back_populates="uploaded_by_user")
    chat_sessions = relationship("ChatSession", back_populates="student")
    quiz_results = relationship("QuizResult", back_populates="student")
    refresh_tokens = relationship("RefreshToken", back_populates="user")
