from typing import List, Dict, Optional
from app.vector.chroma_store import chroma_store
from app.models.cache import QuizCache, SummaryCache
from sqlalchemy.orm import Session


# Mock function_tool decorator for development (OpenAI Agents SDK not available)
def function_tool(func=None):
    """Mock decorator for agent tools."""
    if func:
        return func
    return lambda f: f


def create_agent_tools(db: Session, student_id: int, subject_id: int, class_id: int, school_id: int):
    """Create the 7 tools for the EduBot tutor agent."""

    @function_tool
    def search_syllabus_tool(query: str) -> str:
        """Search the syllabus content using vector search. Returns top-5 relevant chunks."""
        try:
            # Build collection name
            from app.models.subject import Subject
            from app.models.class_ import Class
            from app.models.school import School

            subject = db.query(Subject).filter(Subject.id == subject_id).first()
            class_obj = db.query(Class).filter(Class.id == class_id).first()
            school = db.query(School).filter(School.id == school_id).first()

            if not all([subject, class_obj, school]):
                return "Error: Could not find subject/class/school"

            collection_name = f"s{school.code}_c{class_obj.name}_sub{subject.name}"
            collection_name = collection_name.lower().replace(" ", "_").replace("-", "_")

            results = chroma_store.search(collection_name, query, top_k=5)

            if not results:
                return "No relevant content found in the syllabus."

            # Format results
            formatted = []
            for i, result in enumerate(results, 1):
                formatted.append(f"{i}. {result['text']}\n")

            return "\n".join(formatted)

        except Exception as e:
            return f"Error searching syllabus: {str(e)}"

    @function_tool
    def check_topic_in_syllabus_tool(topic: str) -> str:
        """Check if a topic exists in the uploaded syllabus content. Returns 'yes' or 'no' with explanation."""
        try:
            from app.models.subject import Subject
            from app.models.class_ import Class
            from app.models.school import School

            subject = db.query(Subject).filter(Subject.id == subject_id).first()
            class_obj = db.query(Class).filter(Class.id == class_id).first()
            school = db.query(School).filter(School.id == school_id).first()

            if not all([subject, class_obj, school]):
                return "no - Error: Could not find subject/class/school"

            collection_name = f"s{school.code}_c{class_obj.name}_sub{subject.name}"
            collection_name = collection_name.lower().replace(" ", "_").replace("-", "_")

            results = chroma_store.search(collection_name, topic, top_k=1)

            if results and results[0].get("distance", float('inf')) < 1.0:
                return f"yes - Topic '{topic}' is covered in the syllabus."
            else:
                return f"no - Topic '{topic}' was not found in the uploaded syllabus content."

        except Exception as e:
            return f"no - Error checking topic: {str(e)}"

    @function_tool
    def get_available_subjects_tool() -> str:
        """Get list of subjects available to the student."""
        try:
            from app.models.student import StudentSubject
            from app.models.subject import Subject

            assignments = db.query(StudentSubject).filter(
                StudentSubject.student_id == student_id
            ).all()

            if not assignments:
                return "No subjects assigned yet."

            subject_ids = [a.subject_id for a in assignments]
            subjects = db.query(Subject).filter(Subject.id.in_(subject_ids)).all()

            subject_list = [f"- {s.name} (ID: {s.id})" for s in subjects]
            return "Available subjects:\n" + "\n".join(subject_list)

        except Exception as e:
            return f"Error getting subjects: {str(e)}"

    @function_tool
    def get_session_memory_tool() -> str:
        """Retrieve current session context including current topic and topics covered."""
        try:
            from app.models.session import ChatSession

            session = db.query(ChatSession).filter(
                ChatSession.student_id == student_id,
                ChatSession.subject_id == subject_id,
                ChatSession.is_active == True,
            ).order_by(ChatSession.updated_at.desc()).first()

            if not session:
                return "No active session found."

            info = f"""
            Current Topic: {session.current_topic or 'Not set'}
            Topics Covered: {', '.join(session.topics_covered) if session.topics_covered else 'None yet'}
            Message Count: {len(session.messages) if session.messages else 0}
            """
            return info.strip()

        except Exception as e:
            return f"Error getting session memory: {str(e)}"

    @function_tool
    def save_session_memory_tool(topic: str, topics_covered: List[str]) -> str:
        """Save current topic and update topics covered list."""
        try:
            from app.models.session import ChatSession

            session = db.query(ChatSession).filter(
                ChatSession.student_id == student_id,
                ChatSession.subject_id == subject_id,
                ChatSession.is_active == True,
            ).order_by(ChatSession.updated_at.desc()).first()

            if session:
                session.current_topic = topic
                # Merge new topics with existing, avoiding duplicates
                existing = set(session.topics_covered or [])
                existing.update(topics_covered)
                session.topics_covered = list(existing)
                db.commit()
                return f"Session memory updated. Current topic: {topic}"
            else:
                return "No active session to update."

        except Exception as e:
            return f"Error saving session memory: {str(e)}"

    @function_tool
    def get_quiz_tool(content_id: Optional[int] = None) -> str:
        """Get quiz questions for content. Returns cached quiz or generates new one."""
        try:
            cache_query = db.query(QuizCache)
            if content_id:
                cache_query = cache_query.filter(QuizCache.content_id == content_id)

            cache = cache_query.first()

            if cache:
                import json
                questions = cache.questions
                formatted = f"Quiz: {cache.chapter_name}\n\n"
                for i, q in enumerate(questions[:5], 1):  # Show first 5
                    formatted += f"{i}. {q['question']}\n"
                    for j, opt in enumerate(q['options'], ord('A')):
                        formatted += f"   {chr(j)}. {opt}\n"
                    formatted += "\n"
                return formatted
            else:
                return "No quiz available for this content yet. Please ask your teacher to upload and process the content."

        except Exception as e:
            return f"Error getting quiz: {str(e)}"

    @function_tool
    def get_summary_tool(content_id: Optional[int] = None) -> str:
        """Get summary/Q&A for content. Returns cached summary."""
        try:
            from app.models.cache import SummaryCache

            cache_query = db.query(SummaryCache)
            if content_id:
                cache_query = cache_query.filter(SummaryCache.content_id == content_id)

            cache = cache_query.first()

            if cache:
                summary = f"Summary: {cache.chapter_name}\n\n"

                if cache.qa_pairs:
                    summary += "Q&A Pairs:\n"
                    for i, qa in enumerate(cache.qa_pairs[:3], 1):
                        summary += f"{i}. Q: {qa['question']}\n   A: {qa['answer']}\n\n"

                if cache.key_definitions:
                    summary += "Key Definitions:\n"
                    for defn in cache.key_definitions[:5]:
                        summary += f"- {defn['term']}: {defn['definition']}\n"

                if cache.short_notes:
                    summary += "\nShort Notes:\n"
                    for note in cache.short_notes[:5]:
                        summary += f"- {note}\n"

                return summary
            else:
                return "No summary available yet. Please ask your teacher to upload and process the content."

        except Exception as e:
            return f"Error getting summary: {str(e)}"

    return [
        search_syllabus_tool,
        check_topic_in_syllabus_tool,
        get_available_subjects_tool,
        get_session_memory_tool,
        save_session_memory_tool,
        get_quiz_tool,
        get_summary_tool,
    ]
