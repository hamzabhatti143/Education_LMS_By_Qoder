"""
Migration script v2 — adds new columns and tables for the student portal upgrade.
Run: python migrate_v2.py
"""
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from sqlalchemy import text, inspect
from app.database import engine, Base, SessionLocal
from app.models import *  # noqa: F401, F403


def get_existing_columns(inspector, table_name):
    cols = inspector.get_columns(table_name)
    return {c["name"] for c in cols}


def migrate():
    inspector = inspect(engine)

    with engine.connect() as conn:
        # 1. Add title column to chat_sessions
        existing = get_existing_columns(inspector, "chat_sessions")
        if "title" not in existing:
            conn.execute(text("ALTER TABLE chat_sessions ADD COLUMN title VARCHAR(255)"))
            conn.commit()
            print("  + chat_sessions.title added")
        else:
            print("  = chat_sessions.title already exists")

        # 2. Add content_id column to quiz_results
        existing = get_existing_columns(inspector, "quiz_results")
        if "content_id" not in existing:
            conn.execute(text("ALTER TABLE quiz_results ADD COLUMN content_id INTEGER"))
            conn.commit()
            print("  + quiz_results.content_id added")
        else:
            print("  = quiz_results.content_id already exists")

        # 3. Add answers column to quiz_results
        if "answers" not in existing:
            conn.execute(text("ALTER TABLE quiz_results ADD COLUMN answers JSON"))
            conn.commit()
            print("  + quiz_results.answers added")
        else:
            print("  = quiz_results.answers already exists")

        # 4. Create student_notes table if not exists
        existing_tables = inspector.get_table_names()
        if "student_notes" not in existing_tables:
            Base.metadata.create_all(bind=engine)
            print("  + student_notes table created")
        else:
            print("  = student_notes table already exists")

    print("\nMigration v2 complete!")


if __name__ == "__main__":
    try:
        from app.config import settings
        settings.validate()
        print("Running migration v2...\n")
        migrate()
    except EnvironmentError as e:
        print(f"Environment validation failed: {e}")
        sys.exit(1)
    except Exception as e:
        print(f"Migration failed: {e}")
        sys.exit(1)
