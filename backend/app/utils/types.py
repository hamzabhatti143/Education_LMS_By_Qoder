from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


# Auth Schemas
class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    refresh_token: str


class TokenData(BaseModel):
    user_id: int
    email: str
    role: str


class UserLogin(BaseModel):
    email: str
    password: str


class UserRegister(BaseModel):
    full_name: str
    email: str
    school_code: str
    password: str


class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str


# School Schemas
class SchoolRegister(BaseModel):
    school_name: str
    institution_type: str
    admin_email: str
    password: str


class SchoolResponse(BaseModel):
    id: int
    name: str
    code: str
    institution_type: Optional[str] = None
    domain: Optional[str] = None
    is_active: bool
    teacher_auto_approve: bool

    class Config:
        from_attributes = True


# Class Schemas
class ClassCreate(BaseModel):
    name: str
    teacher_id: int


class ClassUpdate(BaseModel):
    name: str


class ClassResponse(BaseModel):
    id: int
    name: str
    school_id: int
    teacher_id: int
    is_active: bool

    class Config:
        from_attributes = True


# Subject Schemas
class SubjectCreate(BaseModel):
    name: str
    class_id: int


class SubjectResponse(BaseModel):
    id: int
    name: str
    class_id: int
    school_id: int
    is_active: bool

    class Config:
        from_attributes = True


# Student Schemas
class StudentAdd(BaseModel):
    full_name: str
    roll_no: str
    class_id: int


class StudentUpdate(BaseModel):
    full_name: str
    roll_no: str


class StudentAssignSubjects(BaseModel):
    subject_ids: List[int]


# Content Schemas
class ContentUpload(BaseModel):
    title: str
    chapter_name: Optional[str] = None
    subject_id: int
    class_id: int


class ContentResponse(BaseModel):
    id: int
    title: str
    chapter_name: Optional[str] = None
    file_type: str
    is_published: bool
    is_processed: bool
    processing_status: str
    created_at: datetime

    class Config:
        from_attributes = True


# Chat Schemas
class ChatMessage(BaseModel):
    message: str
    subject_id: int
    session_id: Optional[int] = None


class ChatSessionCreate(BaseModel):
    subject_id: int


class QuizResultSubmit(BaseModel):
    score: int
    total: int
    weak_topics: List[str]
    subject_id: int
    class_id: int


# Admin Schemas
class TeacherCreate(BaseModel):
    full_name: str
    email: str
    password: Optional[str] = None


class TeacherUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None


class TeacherStatusUpdate(BaseModel):
    is_active: bool


class TeacherClassAssignment(BaseModel):
    """Full set of class ids the teacher should be assigned to."""
    class_ids: List[int]


class AdminClassCreate(BaseModel):
    name: str
    teacher_id: Optional[int] = None


class AdminClassUpdate(BaseModel):
    name: Optional[str] = None
    teacher_id: Optional[int] = None


class SchoolSettingsUpdate(BaseModel):
    name: Optional[str] = None
    institution_type: Optional[str] = None
    teacher_auto_approve: Optional[bool] = None


class AdminChangePassword(BaseModel):
    old_password: str
    new_password: str
