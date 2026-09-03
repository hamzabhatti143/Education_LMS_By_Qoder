// NOTE: the deployed backend uses UUID string identifiers, so all id/*_id
// fields are typed as `string`. Numeric metrics (counts, scores) stay `number`.

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'super_admin' | 'teacher' | 'student';
  is_verified: boolean;
  school_id?: string;
}

export interface School {
  id: string;
  name: string;
  code: string;
  institution_type?: string;
  domain?: string | null;
  is_active?: boolean;
  teacher_auto_approve: boolean;
  created_at?: string;
}

export interface AssignedTeacher {
  id: string;
  full_name: string;
  email: string;
}

export interface ClassSubject {
  id: string;
  name: string;
}

export interface Class {
  id: string;
  name: string;
  school_id: string;
  is_active: boolean;
  created_at?: string;
  student_count?: number;
  subjects?: ClassSubject[];
  assigned_teachers?: AssignedTeacher[];
}

export interface Subject {
  id: string;
  name: string;
}

export interface Student {
  student_id: string;
  user_id: string;
  full_name: string;
  email: string;
  roll_number: string;
  class_id?: string;
  subjects?: ClassSubject[];
  status?: string;
  created_at?: string;
}

// ─── Admin view models ──────────────────────────────────────────────────────────
export interface AdminDashboardStats {
  total_teachers: number;
  total_students: number;
  total_classes: number;
  total_content: number;
}

export interface AdminRecentContent {
  id: string;
  title: string;
  chapter_name?: string;
  file_type: string;
  is_published: boolean;
  uploaded_by: string;
  subject_name: string;
  created_at: string;
}

export interface AdminClassOverview {
  id: string;
  name: string;
  student_count: number;
  teacher_name: string;
}

export interface AdminDashboardData {
  stats: AdminDashboardStats;
  recent_content: AdminRecentContent[];
  classes_overview: AdminClassOverview[];
}

export interface TeacherListItem {
  id: string;
  full_name: string;
  email: string;
  is_active: boolean;
  is_verified: boolean;
  class_count: number;
  student_count: number;
  content_count: number;
  created_at: string;
}

export interface AdminClassListItem {
  id: string;
  name: string;
  teacher_id: string;
  teacher_name: string;
  student_count: number;
  subject_count: number;
  content_count: number;
}

export interface SchoolSettings {
  id: string;
  name: string;
  code: string;
  institution_type?: string;
  is_active?: boolean;
  teacher_auto_approve: boolean;
  created_at?: string;
}

export interface ClassStudentsResponse {
  class: { id: string; name: string };
  students: Student[];
}

// ─── Student-facing view models ─────────────────────────────────────────────────
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
}

export interface SubjectDetail {
  id: string;
  name: string;
  content_count?: number;
}
