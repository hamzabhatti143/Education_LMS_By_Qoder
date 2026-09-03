from openai import OpenAI
from typing import List, Dict, Optional
from app.config import settings


class TutorAgent:
    """AI Tutor that answers questions using injected syllabus context."""

    def __init__(self):
        self.client = OpenAI(api_key=settings.OPENAI_API_KEY)
        self.system_prompt = """You are EduBot, a friendly AI tutor helping students learn from their study materials.

RULES:
1. Answer based on the provided study material context when available.
2. If the material doesn't cover the question, you can explain the concept using your knowledge but clearly note: "This isn't in your uploaded materials, but here's a general explanation."
3. Be encouraging and educational. Explain concepts clearly with examples.
4. Use Roman English (Hinglish) when the student writes in Roman English. Use English when they write in English.
5. Keep responses concise but thorough — aim for 2-4 paragraphs.
6. When appropriate, suggest related topics the student might want to explore.
7. If asked about something completely unrelated to education, gently redirect: "I'm here to help with your studies! Let's get back to your subject."

FORMAT: Use markdown for structure — headers, bold for key terms, bullet points for lists."""

    def chat(
        self,
        messages: List[Dict],
        context_text: str = "",
        subject_name: str = "",
        topics_covered: Optional[List[str]] = None,
    ) -> str:
        """Process a chat message and return a response."""
        if not settings.OPENAI_API_KEY or settings.OPENAI_API_KEY.startswith("sk-placeholder"):
            return "AI Tutor is currently being configured. Please check back soon — your teacher is setting up the AI assistant for your subjects."

        context_block = ""
        if context_text:
            context_block = f"\n\nSTUDY MATERIAL FOR {subject_name.upper()}:\n{context_text[:4000]}"
        else:
            context_block = f"\n\nNo study materials uploaded for {subject_name} yet. Answer based on general knowledge but note the gap."

        if topics_covered:
            context_block += f"\n\nTOPICS ALREADY DISCUSSED: {', '.join(topics_covered)}"

        system = self.system_prompt + context_block

        api_messages = [{"role": "system", "content": system}]
        for msg in messages[-20:]:
            api_messages.append({"role": msg["role"], "content": msg["content"]})

        response = self.client.chat.completions.create(
            model="gpt-4o-mini",
            messages=api_messages,
            temperature=0.7,
            max_tokens=1000,
        )

        return response.choices[0].message.content or "I'm here to help! What would you like to learn about?"
