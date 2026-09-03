"""
Migration script v3 — adds school_id to students + unique index on (school_id, roll_number).
Run: python migrate_v3.py
"""
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from sqlalchemy import text, inspect
from app.database import engine


def get_existing_columns(inspector, table_name):
    cols = inspector.get_columns(table_name)
    return {c["name"] for c in cols}


def get_existing_indexes(inspector, table_name):
    indexes = inspector.get_indexes(table_name)
    return {idx["name"] for idx in indexes}


def migrate():
    inspector = inspect(engine)

    with engine.connect() as conn:
        # 1. Add school_id column to students
        existing = get_existing_columns(inspector, "students")
        if "school_id" not in existing:
            conn.execute(text("ALTER TABLE students ADD COLUMN school_id INTEGER"))
            conn.commit()
            print("  + students.school_id added")
        else:
            print("  = students.school_id already exists")

        # 2. Backfill school_id from users table
        result = conn.execute(text(
            "UPDATE students SET school_id = ("
            "SELECT u.school_id FROM users u WHERE u.id = students.user_id"
            ") WHERE school_id IS NULL"
        ))
        conn.commit()
        if result.rowcount > 0:
            print(f"  + backfilled school_id for {result.rowcount} students")
        else:
            print("  = all students already have school_id")

        # 3. Check for duplicate roll numbers before creating unique index
        existing_indexes = get_existing_indexes(inspector, "students")
        index_name = "uq_students_school_roll"

        if index_name not in existing_indexes:
            dupes = conn.execute(text(
                "SELECT u.school_id, s.roll_number, COUNT(*) as cnt "
                "FROM students s JOIN users u ON u.id = s.user_id "
                "GROUP BY u.school_id, s.roll_number HAVING cnt > 1"
            )).fetchall()

            if dupes:
                print(f"  ! Found {len(dupes)} duplicate roll numbers — skipping unique index")
                for d in dupes:
                    print(f"    school_id={d[0]}, roll_number={d[1]}, count={d[2]}")
            else:
                conn.execute(text(
                    f"CREATE UNIQUE INDEX {index_name} ON students (school_id, roll_number)"
                ))
                conn.commit()
                print(f"  + unique index {index_name} created")
        else:
            print(f"  = index {index_name} already exists")

    print("\nMigration v3 complete!")


if __name__ == "__main__":
    try:
        from app.config import settings
        settings.validate()
        print("Running migration v3...\n")
        migrate()
    except EnvironmentError as e:
        print(f"Environment validation failed: {e}")
        sys.exit(1)
    except Exception as e:
        print(f"Migration failed: {e}")
        sys.exit(1)
