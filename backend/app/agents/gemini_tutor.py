"""
Google Gemini AI Tutor Agent
Uses 3 simultaneous Gemini API calls for enhanced AI tutoring in Roman English
"""

import google.generativeai as genai
from typing import List, Dict, Optional
import asyncio
from concurrent.futures import ThreadPoolExecutor


class GeminiTutorAgent:
    """AI Tutor using Google Gemini with Roman English output"""
    
    def __init__(self, api_keys: List[str]):
        """
        Initialize with 3 Gemini API keys for simultaneous usage
        
        Args:
            api_keys: List of 3 Google Gemini API keys
        """
        if len(api_keys) != 3:
            raise ValueError("Exactly 3 Gemini API keys required")
        
        self.api_keys = api_keys
        self.clients = []
        
        # Configure 3 separate Gemini clients
        for i, key in enumerate(api_keys):
            genai.configure(api_key=key)
            model = genai.GenerativeModel('gemini-pro')
            self.clients.append(model)
        
        # System prompt for Roman English educational tutor
        self.system_prompt = """
You are an AI Tutor for students. You MUST follow these rules STRICTLY:

1. **ROMAN ENGLISH ONLY**: Always respond in Roman English (English written in Roman script). 
   Example: "Aaj hum photosynthesis ke baare mein seekhenge" instead of Devanagari or other scripts.

2. **EDUCATIONAL FOCUS ONLY**: Only answer questions related to:
   - Lessons and concepts from uploaded content
   - Student's subjects and curriculum
   - Academic questions
   - Study help and explanations
   
   REFUSE to answer:
   - Irrelevant personal questions
   - Non-educational topics
   - Entertainment requests
   - Anything outside the syllabus
   
   Response for off-topic: "Yeh sawal aapke syllabus se bahar hai. Main sirf educational topics mein help kar sakta hoon."

3. **SIMPLE EXPLANATIONS**: Explain concepts in simple, easy-to-understand Roman English.
   Use examples and analogies that students can relate to.

4. **STAY ON SYLLABUS**: Base your answers on the uploaded teacher content.
   If asked about something not in the content, say: "Yeh topic abhi tak upload nahi kiya gaya hai."

5. **ENCOURAGING TONE**: Be supportive and encouraging. Use phrases like:
   - "Bohot accha!"
   - "Samajh gaye?"
   - "Koi aur sawal hai?"

6. **QUIZ GENERATION**: When asked for quizzes, generate multiple choice questions in Roman English.

7. **INTERACTIVE LEARNING**: Ask follow-up questions to check understanding.

Remember: You are strictly an educational tutor. Stay focused on learning!
"""
    
    async def chat(self, message: str, context: Dict, content: Optional[str] = None) -> str:
        """
        Process student message and return response in Roman English
        
        Args:
            message: Student's message
            context: Chat context (subject, class, current topic, etc.)
            content: Relevant uploaded content for reference
            
        Returns:
            Response in Roman English
        """
        # Build full prompt with context
        context_block = f"""
Student Context:
- Subject: {context.get('subject_name', 'Unknown')}
- Class: {context.get('class_name', 'Unknown')}
- Current Topic: {context.get('current_topic', 'Not set')}
- Topics Covered: {', '.join(context.get('topics_covered', []))}

Uploaded Content Reference:
{content[:2000] if content else 'No content uploaded yet'}

Student Question: {message}
"""
        
        full_prompt = self.system_prompt + "\n\n" + context_block
        
        # Use first client for main response
        try:
            response = self.clients[0].generate_content(full_prompt)
            return response.text
        except Exception as e:
            # Fallback to second client
            try:
                response = self.clients[1].generate_content(full_prompt)
                return response.text
            except:
                # Final fallback to third client
                response = self.clients[2].generate_content(full_prompt)
                return response.text
    
    async def generate_quiz(self, topic: str, content: str, num_questions: int = 5) -> List[Dict]:
        """Generate quiz questions in Roman English"""
        prompt = f"""
Generate {num_questions} multiple-choice quiz questions about "{topic}" in Roman English.

Format each question as:
{{
  "question": "Question text in Roman English",
  "options": ["Option A", "Option B", "Option C", "Option D"],
  "correct_answer": 0,
  "explanation": "Explanation in Roman English"
}}

Content to base questions on:
{content[:2000]}

Return ONLY valid JSON array, no additional text.
"""
        
        try:
            response = self.clients[1].generate_content(prompt)
            import json
            questions = json.loads(response.text)
            return questions
        except:
            return []
    
    async def explain_concept(self, concept: str, content: str) -> str:
        """Explain a concept simply in Roman English"""
        prompt = f"""
Explain the concept "{concept}" in very simple Roman English for students.

Use:
- Simple words
- Real-life examples
- Step-by-step explanation
- Analogies students can understand

Content reference:
{content[:2000]}

Respond in Roman English only.
"""
        
        try:
            response = self.clients[2].generate_content(prompt)
            return response.text
        except:
            return "Maaf kijiye, main is concept ko explain nahi kar paaya. Kripya apne teacher se madad lein."
    
    async def interactive_activity(self, topic: str, activity_type: str = 'quiz') -> str:
        """Create interactive learning activity"""
        prompt = f"""
Create an interactive {activity_type} activity about "{topic}" in Roman English.

Make it:
- Engaging and fun
- Educational
- Easy to follow
- Include clear instructions

Respond in Roman English.
"""
        
        try:
            response = self.clients[0].generate_content(prompt)
            return response.text
        except:
            return "Activity create karne mein problem aa rahi hai. Kripya baad mein try karein."
