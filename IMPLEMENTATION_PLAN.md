# EduPlatform LMS - Complete Implementation Plan

## System Flow Overview

```
1. School Registration → 2. Admin Portal → 3. Teacher Management → 
4. Teacher Portal → 5. Class/Student/Subject Creation → 
6. Content Upload → 7. Student Login → 8. AI Tutor (Gemini)
```

---

## Phase 1: School Registration & Admin Portal ✅ (Already Built)

### Current Status:
- ✅ School registration endpoint exists
- ✅ Admin user created automatically
- ✅ School code generation

### What's Working:
```bash
POST /api/schools/register
{
  "school_name": "My School",
  "institution_type": "school",
  "admin_email": "admin@school.edu",
  "password": "password"
}
```

Returns school_code for teacher registration.

---

## Phase 2: Admin Portal - Add Teachers (To Build)

### Features Needed:
1. **Admin Dashboard**
   - View all teachers
   - Add new teachers
   - Approve/reject teacher registrations
   - Manage school settings

2. **Teacher Addition Flow**
   ```
   Admin adds teacher → Teacher gets email with temp password → 
   Teacher logs in → Teacher creates classes
   ```

### API Endpoints to Add:
```python
# Admin routes
POST /api/admin/teachers/add        # Add teacher manually
GET  /api/admin/teachers            # List all teachers
POST /api/admin/teachers/{id}/approve  # Approve pending teacher
POST /api/admin/teachers/{id}/reject   # Reject pending teacher
```

---

## Phase 3: Teacher Portal (Partially Built)

### Current Status:
- ✅ Teacher dashboard exists
- ✅ Can view classes, students, content stats
- ❌ Cannot create classes yet
- ❌ Cannot add students yet
- ❌ Cannot upload content yet

### Features to Build:

#### 3.1 Create Classes
```typescript
// Frontend: /teacher/classes/new
POST /api/classes
{
  "name": "Class 10-A",
  "teacher_id": 5
}
```

#### 3.2 Add Students
```typescript
// Frontend: /teacher/students/add
POST /api/students/add-single
{
  "full_name": "Ahmed Khan",
  "roll_no": "101",
  "class_id": 1
}

// Bulk upload via Excel
POST /api/students/bulk-upload
FormData: { file: excel_file, class_id: 1 }
```

#### 3.3 Create Subjects
```typescript
POST /api/subjects
{
  "name": "Physics",
  "class_id": 1
}
```

#### 3.4 Assign Special Subjects
```typescript
POST /api/students/{student_id}/assign-subjects
{
  "subject_ids": [1, 2, 5]  // Including special subjects
}
```

#### 3.5 Upload Content
```typescript
POST /api/content/upload
FormData: {
  file: pdf/docx/image,
  title: "Chapter 1: Photosynthesis",
  chapter_name: "Photosynthesis",
  subject_id: 1,
  class_id: 1
}
```

Backend processes:
1. Extract text (PDF/DOCX/OCR)
2. Store in vector database
3. Generate quiz cache
4. Generate summary cache

---

## Phase 4: Student Portal & AI Tutor (To Build)

### Current Status:
- ✅ Student dashboard exists
- ✅ Shows quiz results and progress
- ❌ No AI Tutor chat interface
- ❌ No Gemini integration

### Features to Build:

#### 4.1 AI Tutor Chat Interface
```typescript
// Frontend: /student/chat?subject_id=X
POST /api/chat/message
{
  "message": "Photosynthesis kya hai?",
  "subject_id": 1,
  "session_id": 123
}
```

Response from Gemini Tutor:
```
"Photosynthesis woh process hai jisme plants sunlight use karke 
apna khana banate hain. Yeh process leaves mein hota hai jahan 
chlorophyll naam ka green pigment hota hai..."
```

#### 4.2 Quiz Generation
```typescript
POST /api/chat/quiz
{
  "topic": "Photosynthesis",
  "subject_id": 1,
  "num_questions": 5
}
```

#### 4.3 Interactive Activities
```typescript
POST /api/chat/activity
{
  "topic": "Cell Structure",
  "activity_type": "quiz" | "flashcards" | "matching"
}
```

---

## Phase 5: Google Gemini Integration (Critical)

### Setup Requirements:

1. **Get 3 Gemini API Keys** from Google AI Studio:
   - Go to https://makersuite.google.com/app/apikey
   - Create 3 separate API keys
   - Store in backend `.env`:
   ```env
   GEMINI_API_KEY_1=AIzaSy...
   GEMINI_API_KEY_2=AIzaSy...
   GEMINI_API_KEY_3=AIzaSy...
   ```

2. **Install Gemini SDK**:
   ```bash
   pip install google-generativeai
   ```

3. **Update requirements.txt**:
   ```
   google-generativeai>=0.3.0
   ```

### How 3 APIs Work Simultaneously:

```python
# gemini_tutor.py
class GeminiTutorAgent:
    def __init__(self):
        # 3 separate clients for parallel processing
        self.client_1 = genai.GenerativeModel('gemini-pro')  # Main chat
        self.client_2 = genai.GenerativeModel('gemini-pro')  # Quiz generation
        self.client_3 = genai.GenerativeModel('gemini-pro')  # Concept explanation
    
    async def handle_student_request(self, message):
        # Use client_1 for main response
        # Use client_2 if quiz requested
        # Use client_3 if concept explanation needed
        # All 3 can work simultaneously!
```

### Roman English System Prompt:

The key is in the system prompt that forces Roman English output:

```python
system_prompt = """
You are an AI Tutor. ALWAYS respond in ROMAN ENGLISH.

Examples of Roman English:
- "Aaj hum biology seekhenge" ✓
- "Photosynthesis kya hai?" ✓
- "Bohot accha, samajh gaye!" ✓

DO NOT use:
- Devanagari script (आज हम बायोलॉजी सीखेंगे) ✗
- Urdu script (آج ہم بائیولوجی سیکھیں گے) ✗

Stay focused on EDUCATIONAL topics only.
Refuse irrelevant questions politely in Roman English.
"""
```

---

## Implementation Priority

### Week 1: Core Teacher Features
1. ✅ Fix logout button (DONE)
2. Create class management UI
3. Add student management UI
4. Subject creation and assignment
5. Content upload interface

### Week 2: Gemini Integration
1. Install google-generativeai
2. Configure 3 API keys
3. Create GeminiTutorAgent class
4. Test Roman English responses
5. Integrate with chat endpoint

### Week 3: Student AI Tutor
1. Build chat interface
2. Add quiz generation
3. Add interactive activities
4. Session memory tracking
5. Topic coverage tracking

### Week 4: Polish & Testing
1. End-to-end testing
2. Error handling
3. Performance optimization
4. User experience improvements

---

## Current File Structure for New Features

```
backend/
├── app/
│   ├── agents/
│   │   └── gemini_tutor.py          # NEW - Gemini AI Tutor
│   ├── routers/
│   │   ├── admin.py                 # TODO - Admin portal
│   │   └── gemini_chat.py           # TODO - Gemini chat endpoint
│   └── tools/
│       └── gemini_quiz_generator.py # TODO - Quiz generation

frontend/
├── src/
│   ├── app/
│   │   ├── admin/                   # TODO - Admin portal pages
│   │   ├── teacher/
│   │   │   ├── classes/             # TODO - Class management
│   │   │   ├── students/            # TODO - Student management
│   │   │   └── content/             # TODO - Content upload
│   │   └── student/
│   │       └── chat/                # TODO - AI Tutor chat
│   └── lib/
│       └── gemini.ts                # TODO - Gemini API client
```

---

## Next Immediate Steps

1. **Fix Logout** ✅ (Done above)
2. **Add Gemini dependencies** to requirements.txt
3. **Create admin router** for teacher management
4. **Build teacher UI** for classes/students/subjects
5. **Integrate Gemini** into chat endpoint
6. **Build student chat interface**

Would you like me to implement any specific part first?
