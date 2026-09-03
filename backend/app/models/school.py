from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.sql import func
from app.database import Base


class School(Base):
    __tablename__ = "schools"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    code = Column(String(50), unique=True, nullable=False, index=True)
    institution_type = Column(String(100))
    domain = Column(String(255))
    is_active = Column(Boolean, default=True)
    teacher_auto_approve = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
