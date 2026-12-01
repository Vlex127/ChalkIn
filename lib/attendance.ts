export type StudentCourse = {
  courseId: string;
  courseCode: string;
  courseTitle: string | null;
  totalSessions: number;
  attended: number;
};

export type AdminCourseAttendance = {
  course_id: string;
  course_code: string;
  course_title: string | null;
  semester: string;
  lecturers: string;
  total_sessions: number;
  roster_count: number;
  verified_count: number;
  flagged_count: number;
  pending_count: number;
  rejected_count: number;
};

export type LecturerProfile = {
  id: string;
  full_name: string;
  staff_no: string | null;
  approved: boolean;
  created_at: string;
};
