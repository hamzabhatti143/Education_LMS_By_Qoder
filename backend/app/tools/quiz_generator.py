from typing import List, Dict
import json
from openai import OpenAI
from app.config import settings


class QuizGenerator:
    """Generate quizzes from extracted text content."""

    def __init__(self):
        self.client = OpenAI(api_key=settings.OPENAI_API_KEY)

    def generate_quiz(
        self,
        text: str,
        subject_name: str,
        chapter_name: str,
        num_questions: int = 10
    ) -> List[Dict]:
        """Generate multiple choice questions from text."""
        if not settings.OPENAI_API_KEY or settings.OPENAI_API_KEY.startswith("sk-placeholder"):
            return []

        prompt = f"""Generate {num_questions} multiple-choice questions based on the following {subject_name} content about "{chapter_name}".

Each question should have:
- A clear question stem
- 4 options (A, B, C, D)
- One correct answer (index 0-3)
- A brief explanation

Content:
{text[:3000]}

Return a JSON object with key "questions" containing an array:
{{"questions": [{{"question": "...", "options": ["A", "B", "C", "D"], "correct_answer": 0, "explanation": "..."}}]}}"""

        response = self.client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.7,
            response_format={"type": "json_object"},
        )

        content = response.choices[0].message.content
        data = json.loads(content)
        questions = data.get("questions", data) if isinstance(data, dict) else data

        return questions[:num_questions]
