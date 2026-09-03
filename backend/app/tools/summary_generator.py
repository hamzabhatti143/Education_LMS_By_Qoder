from typing import Dict, List
import json
from openai import OpenAI
from app.config import settings


class SummaryGenerator:
    """Generate summaries and Q&A pairs from content."""

    def __init__(self):
        self.client = OpenAI(api_key=settings.OPENAI_API_KEY)

    def generate_qa_summary(self, text: str, subject_name: str, chapter_name: str) -> Dict:
        """Generate Q&A pairs, key definitions, and short notes."""
        if not settings.OPENAI_API_KEY or settings.OPENAI_API_KEY.startswith("sk-placeholder"):
            return {"qa_pairs": [], "key_definitions": [], "short_notes": []}

        prompt = f"""Analyze the following {subject_name} content about "{chapter_name}" and create a comprehensive study summary.

Guidelines:
- Create 5-8 important Q&A pairs covering main concepts
- Extract 5-10 key terms with clear definitions
- Provide 5-7 concise short notes summarizing key points
- Keep answers clear and educational
- Focus on exam-relevant information

Content:
{text[:3000]}

Return a JSON object with these keys:
{{"qa_pairs": [{{"question": "...", "answer": "..."}}], "key_definitions": [{{"term": "...", "definition": "..."}}], "short_notes": ["Note 1", "Note 2"]}}"""

        response = self.client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.5,
            response_format={"type": "json_object"},
        )

        content = response.choices[0].message.content
        return json.loads(content)
