"""
Database initialization script.
Run this to create all tables and apply migrations.
"""
import sys
import os

# Add parent directory to path
sys.path.insert(0, os.path.dirname(__file__))

from app.database import Base, engine
from app.models import *  # noqa: F401, F403


def init_db():
    """Create all tables."""
    print("Creating database tables...")
    Base.metadata.create_all(bind=engine)
    print("Database tables created successfully!")


if __name__ == "__main__":
    try:
        from app.config import settings
        settings.validate()
        print("Environment variables validated successfully!")
        init_db()
    except EnvironmentError as e:
        print(f"Environment validation failed: {e}")
        print("Please copy .env.example to .env and fill in required values.")
        sys.exit(1)
    except Exception as e:
        print(f"Failed to initialize database: {e}")
        sys.exit(1)
