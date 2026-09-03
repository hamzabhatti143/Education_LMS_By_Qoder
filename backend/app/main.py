from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.config import settings
from app.routers import auth, schools, classes, subjects, students, teachers, content, chat, analytics
from app.routers import quiz, notes, materials, progress, admin


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events."""
    print("EduPlatform backend starting...")
    settings.validate()
    yield
    print("EduPlatform backend shutting down...")


app = FastAPI(
    title="EduPlatform API",
    description="AI-powered Learning Management System",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(schools.router)
app.include_router(classes.router)
app.include_router(subjects.router)
app.include_router(students.router)
app.include_router(teachers.router)
app.include_router(content.router)
app.include_router(chat.router)
app.include_router(analytics.router)
app.include_router(quiz.router)
app.include_router(notes.router)
app.include_router(materials.router)
app.include_router(progress.router)
app.include_router(admin.router)


@app.get("/")
def root():
    return {"message": "EduPlatform API is running"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}
