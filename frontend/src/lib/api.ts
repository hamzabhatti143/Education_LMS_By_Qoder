import axios from 'axios';

// Backend API base URL. Configured via NEXT_PUBLIC_API_URL (see .env files).
// The fallback is the deployed backend so a build can never accidentally
// resolve to localhost in production; local dev sets the var to localhost.
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hamzabhatti-edu-lms.hf.space/api';

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// The deployed backend issues stateless JWTs with no refresh endpoint, so on
// 401 we clear the session and send the user to the correct login page.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      const path = window.location.pathname;
      if (!path.includes('/login')) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('school_id');
        document.cookie = 'access_token=; path=/; max-age=0';
        window.location.href = path.startsWith('/students') ? '/students/login' : '/login';
      }
    }
    return Promise.reject(error);
  }
);

// ─── Auth ─────────────────────────────────────────────────────────────────────
// The deployed /api/auth/login is an OAuth2 password flow: form-encoded
// `username` + `password`, returning { access_token, token_type, role }.
export async function loginRequest(email: string, password: string) {
  const body = new URLSearchParams();
  body.append('username', email);
  body.append('password', password);
  const res = await api.post('/auth/login', body, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  return res.data as { access_token: string; token_type: string; role: string };
}

export const auth = {
  login: async (email: string, password: string) => {
    const data = await loginRequest(email, password);
    localStorage.setItem('access_token', data.access_token);
    return data;
  },
  studentLogin: async (email: string, password: string) => {
    const data = await loginRequest(email, password);
    localStorage.setItem('access_token', data.access_token);
    document.cookie = `access_token=${data.access_token}; path=/; max-age=${30 * 24 * 60 * 60}; SameSite=Lax`;
    return data;
  },
  me: async () => api.get('/auth/me'),
  // Teacher self-registration with a school code (may require admin approval).
  register: async (data: { full_name: string; email: string; school_code: string; password: string }) =>
    api.post('/auth/register', data),
  logout: async () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('school_id');
    document.cookie = 'access_token=; path=/; max-age=0';
  },
};

// ─── Schools ──────────────────────────────────────────────────────────────────
export const schools = {
  register: async (data: { school_name: string; institution_type: string; admin_email: string; password: string }) =>
    api.post('/schools/register', data),
  my: async () => api.get('/schools/my'),
  update: async (data: { name?: string; institution_type?: string; domain?: string; teacher_auto_approve?: boolean }) =>
    api.put('/schools/my', data),
};

// ─── Classes (many-to-many teacher assignment; subjects nested under class) ─────
// Backend scopes GET /classes/ automatically: admins get all school classes,
// teachers get only classes they are assigned to.
export const classes = {
  getAll: async () => api.get('/classes/'),
  getById: async (classId: string) => api.get(`/classes/${classId}`),
  create: async (data: { name: string }) => api.post('/classes/', data),
  update: async (classId: string, name: string) => api.put(`/classes/${classId}`, { name }),
  remove: async (classId: string) => api.delete(`/classes/${classId}`),
  assignTeacher: async (classId: string, teacherId: string) =>
    api.post(`/classes/${classId}/teachers/${teacherId}`),
  unassignTeacher: async (classId: string, teacherId: string) =>
    api.delete(`/classes/${classId}/teachers/${teacherId}`),
};

// Kept for pages importing `classApi`.
export const classApi = {
  getById: async (classId: string) => api.get(`/classes/${classId}`),
};

// ─── Subjects (nested under a class on the deployed backend) ────────────────────
export const subjects = {
  // Subjects come embedded in the class object.
  getByClass: async (classId: string) => {
    const res = await api.get(`/classes/${classId}`);
    return { ...res, data: res.data?.subjects ?? [] };
  },
  create: async (data: { name: string; class_id: string }) =>
    api.post(`/classes/${data.class_id}/subjects`, { name: data.name }),
  remove: async (classId: string, subjectId: string) =>
    api.delete(`/classes/${classId}/subjects/${subjectId}`),
};

// ─── Teachers (admin-managed) ───────────────────────────────────────────────────
export const teachers = {
  // Self-scoped teacher dashboard. Classes/students are derived from GET /classes/
  // (which correctly reflects the teacher's assignments), merged with the
  // content stat from the analytics endpoint.
  getMyDashboard: async () => {
    const [clsRes, dashRes] = await Promise.all([
      api.get('/classes/'),
      api.get('/analytics/teacher/dashboard').catch(() => ({ data: {} })),
    ]);
    const cls = clsRes.data || [];
    const d: any = dashRes.data || {};
    const total_students = cls.reduce((sum: number, c: any) => sum + (c.student_count ?? 0), 0);
    return {
      ...clsRes,
      data: {
        stats: {
          total_classes: cls.length,
          total_students: total_students || d.total_students || 0,
          total_content: d.total_content_uploaded ?? d.total_content ?? 0,
        },
        classes: cls.map((c: any) => ({
          id: c.id,
          name: c.name,
          student_count: c.student_count ?? 0,
          subject_count: (c.subjects || []).length,
        })),
      },
    };
  },
  getMyClasses: async () => api.get('/classes/'),
  getMySubjects: async () => {
    const res = await api.get('/classes/');
    const subs = (res.data || []).flatMap((c: any) => c.subjects || []);
    return { ...res, data: subs };
  },
};

// ─── Students ───────────────────────────────────────────────────────────────────
export const students = {
  addSingle: async (data: { full_name: string; roll_no: string; class_id: string }) =>
    api.post('/students/add-single', data),
  getByClass: async (classId: string) => api.get(`/students/${classId}/students`),
  bulkUpload: async (file: File, classId: string) => {
    const formData = new FormData();
    formData.append('class_id', classId);
    formData.append('file', file);
    return api.post('/students/bulk-upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  getCredentials: async (classId: string) => api.get(`/students/credentials/${classId}`),
  assignSubjects: async (studentId: string, subjectIds: string[]) =>
    api.post(`/students/${studentId}/assign-subjects`, { subject_ids: subjectIds }),
  applySubjectsAll: async (classId: string, subjectIds: string[]) =>
    api.post(`/students/${classId}/apply-subjects-all`, { subject_ids: subjectIds }),
};

// ─── Content ────────────────────────────────────────────────────────────────────
export const content = {
  upload: async (
    file: File,
    data: { title: string; chapter_name?: string; subject_id: string; class_id: string }
  ) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('class_id', data.class_id);
    formData.append('subject_id', data.subject_id);
    formData.append('title', data.title);
    if (data.chapter_name) formData.append('chapter_name', data.chapter_name);
    return api.post('/content/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  getByClassSubject: async (classId: string, subjectId: string) =>
    api.get(`/content/${classId}/${subjectId}`),
  // Aggregates content across every subject of a class (the backend serves
  // content per class+subject only).
  getByClass: async (classId: string) => {
    const clsRes = await api.get(`/classes/${classId}`);
    const subjectsList = clsRes.data?.subjects || [];
    const perSubject = await Promise.all(
      subjectsList.map((s: any) =>
        api.get(`/content/${classId}/${s.id}`)
          .then((r) => (r.data || []).map((c: any) => ({ ...c, subject_id: c.subject_id ?? s.id, subject_name: c.subject_name ?? s.name })))
          .catch(() => [])
      )
    );
    return { ...clsRes, data: perSubject.flat() };
  },
  getStatus: async (contentId: string) => api.get(`/content/status/${contentId}`),
  publish: async (contentId: string) => api.patch(`/content/${contentId}/publish`),
  remove: async (contentId: string) => api.delete(`/content/${contentId}`),
};

// ─── AI Tutor Chat (student) ────────────────────────────────────────────────────
export const chatApi = {
  subjects: async () => api.get('/chat/subjects'),
  streak: async () => api.get('/chat/streak'),
  listSessions: async () => api.get('/chat/sessions'),
  createSession: async (subjectId: string) =>
    api.post(`/chat/session/new?subject_id=${encodeURIComponent(subjectId)}`),
  getSession: async (sessionId: string) => api.get(`/chat/session/${sessionId}`),
  sendMessage: async (message: string, subjectId?: string, sessionId?: string) =>
    api.post('/chat/message', { message, subject_id: subjectId, session_id: sessionId }),
};

// ─── Student learning content ───────────────────────────────────────────────────
export const studentContent = {
  bySubject: async (subjectId: string) => api.get(`/content/student/${subjectId}`),
  quiz: async (contentId: string, difficulty = 'medium') =>
    api.get(`/content/student/quiz/${contentId}?difficulty=${difficulty}`),
  summary: async (contentId: string, format = 'default') =>
    api.get(`/content/student/summary/${contentId}?format=${format}`),
  submitQuizResult: async (data: {
    content_id: string; score: number; total: number; weak_topics?: string[]; difficulty?: string;
  }) => api.post('/content/student/quiz-result', data),
  quizHistory: async () => api.get('/content/student/quiz-history'),
};

// ─── Analytics ──────────────────────────────────────────────────────────────────
export const analytics = {
  getTeacherDashboard: async () => api.get('/analytics/teacher/dashboard'),
  getAdminOverview: async () => api.get('/analytics/admin/overview'),
  getClassAnalytics: async (classId: string) => api.get(`/analytics/class/${classId}`),
  getStudentProgress: async (studentId: string) => api.get(`/analytics/student/${studentId}`),
};

// ─── Admin facade ───────────────────────────────────────────────────────────────
// Normalizes the deployed responses into the shapes the admin pages consume,
// so the UI layer stays stable while the backend contract differs.
export const adminApi = {
  dashboard: async () => {
    const res = await api.get('/analytics/admin/overview');
    const d = res.data || {};
    return {
      ...res,
      data: {
        stats: {
          total_teachers: d.total_teachers ?? 0,
          total_students: d.total_students ?? 0,
          total_classes: d.total_classes ?? 0,
          total_content: d.total_content ?? 0,
        },
        classes_overview: (d.classes || []).map((c: any) => ({
          id: c.id,
          name: c.name,
          student_count: c.student_count ?? 0,
          teacher_name: c.teacher_name ?? '—',
        })),
        recent_content: (d.recent_activity || []).map((a: any) => ({
          id: a.id ?? a.content_id ?? Math.random().toString(36),
          title: a.title ?? a.message ?? 'Activity',
          file_type: a.file_type ?? '',
          is_published: a.is_published ?? false,
          uploaded_by: a.uploaded_by ?? a.teacher_name ?? '',
          subject_name: a.subject_name ?? '',
          created_at: a.created_at ?? new Date().toISOString(),
        })),
      },
    };
  },

  getSchool: async () => api.get('/schools/my'),
  updateSchool: async (data: { name?: string; institution_type?: string; teacher_auto_approve?: boolean }) =>
    api.put('/schools/my', data),

  // Teachers
  listTeachers: async () => {
    const res = await api.get('/teachers/');
    return {
      ...res,
      data: (res.data || []).map((t: any) => ({
        id: t.id,
        full_name: t.full_name,
        email: t.email,
        is_active: t.is_active ?? true,
        is_verified: t.is_verified ?? true,
        class_count: t.classes_count ?? 0,
        student_count: t.student_count ?? 0,
        content_count: t.content_count ?? 0,
        created_at: t.created_at ?? '',
      })),
    };
  },
  listPendingTeachers: async () => api.get('/teachers/pending'),
  createTeacher: async (data: { full_name: string; email: string; password?: string }) => {
    const res = await api.post('/teachers/', {
      full_name: data.full_name,
      email: data.email,
      password: data.password,
    });
    // Surface the password the admin set so the UI can show credentials.
    return { ...res, data: { ...res.data, email: res.data?.email ?? data.email, initial_password: data.password } };
  },
  approveTeacher: async (id: string) => api.post(`/teachers/${id}/approve`),
  rejectTeacher: async (id: string, reason: string) => api.post(`/teachers/${id}/reject`, { reason }),
  deleteTeacher: async (id: string) => api.delete(`/teachers/${id}`),

  // Teacher ↔ class assignment (many-to-many via assigned_teachers[])
  getTeacherClasses: async (teacherId: string) => {
    const res = await api.get('/classes/');
    const all = res.data || [];
    const isAssigned = (c: any) => (c.assigned_teachers || []).some((t: any) => t.id === teacherId);
    const toItem = (c: any) => ({
      id: c.id,
      name: c.name,
      student_count: c.student_count ?? 0,
      current_teacher_id: teacherId,
      current_teacher_name: (c.assigned_teachers || []).map((t: any) => t.full_name).join(', '),
    });
    return {
      ...res,
      data: {
        assigned: all.filter(isAssigned).map(toItem),
        available: all.filter((c: any) => !isAssigned(c)).map(toItem),
      },
    };
  },
  // Reconciles a teacher's class set against the requested list via per-class
  // assign/unassign calls (the backend has no bulk endpoint).
  setTeacherClasses: async (teacherId: string, classIds: string[]) => {
    const res = await api.get('/classes/');
    const all = res.data || [];
    const want = new Set(classIds);
    const currentlyAssigned = new Set(
      all.filter((c: any) => (c.assigned_teachers || []).some((t: any) => t.id === teacherId)).map((c: any) => c.id)
    );
    const ops: Promise<any>[] = [];
    Array.from(want).forEach((cid) => {
      if (!currentlyAssigned.has(cid)) ops.push(api.post(`/classes/${cid}/teachers/${teacherId}`));
    });
    Array.from(currentlyAssigned).forEach((cid) => {
      if (!want.has(cid as string)) ops.push(api.delete(`/classes/${cid}/teachers/${teacherId}`));
    });
    await Promise.all(ops);
    return { data: { assigned_class_ids: classIds } };
  },

  // Classes
  listClasses: async () => {
    const res = await api.get('/classes/');
    return {
      ...res,
      data: (res.data || []).map((c: any) => ({
        id: c.id,
        name: c.name,
        teacher_id: (c.assigned_teachers?.[0]?.id) ?? '',
        teacher_name: (c.assigned_teachers || []).map((t: any) => t.full_name).join(', ') || 'Unassigned',
        student_count: c.student_count ?? 0,
        subject_count: (c.subjects || []).length,
        content_count: c.content_count ?? 0,
      })),
    };
  },
  createClass: async (data: { name: string; teacher_id?: string }) => {
    const res = await api.post('/classes/', { name: data.name });
    if (data.teacher_id) {
      await api.post(`/classes/${res.data.id}/teachers/${data.teacher_id}`);
    }
    return res;
  },
  updateClass: async (id: string, data: { name?: string; teacher_id?: string }) => {
    if (data.name !== undefined) await api.put(`/classes/${id}`, { name: data.name });
    if (data.teacher_id) await api.post(`/classes/${id}/teachers/${data.teacher_id}`);
    return { data: { message: 'Class updated' } };
  },
  deleteClass: async (id: string) => api.delete(`/classes/${id}`),
  getClassStudents: async (classId: string) => {
    const [clsRes, studRes] = await Promise.all([
      api.get(`/classes/${classId}`),
      api.get(`/students/${classId}/students`),
    ]);
    return {
      ...studRes,
      data: {
        class: { id: clsRes.data?.id, name: clsRes.data?.name },
        students: studRes.data || [],
      },
    };
  },

  // Students (per-class on the deployed backend)
  createStudent: async (data: { full_name: string; roll_no: string; class_id: string }) =>
    api.post('/students/add-single', data),
  listClassStudents: async (classId: string) => api.get(`/students/${classId}/students`),
};

export default api;
