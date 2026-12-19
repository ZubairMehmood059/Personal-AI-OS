import { apiRequest } from '@/api/client';
import type {
  AssignmentDto,
  AssignmentRequestDto,
  BlockDto,
  BlockRequestDto,
  CourseDto,
  CourseRequestDto,
  ExamDto,
  ExamRequestDto,
  StudySnapshotDto,
} from '@/api/contracts';

export function fetchStudySnapshot(): Promise<StudySnapshotDto> {
  return apiRequest<StudySnapshotDto>('/study');
}

export function createCourse(body: CourseRequestDto): Promise<CourseDto> {
  return apiRequest<CourseDto>('/study/courses', { method: 'POST', body });
}

export function updateCourse(id: string, body: CourseRequestDto): Promise<CourseDto> {
  return apiRequest<CourseDto>(`/study/courses/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteCourse(id: string): Promise<void> {
  return apiRequest<void>(`/study/courses/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function createAssignment(body: AssignmentRequestDto): Promise<AssignmentDto> {
  return apiRequest<AssignmentDto>('/study/assignments', { method: 'POST', body });
}

export function updateAssignment(
  id: string,
  body: AssignmentRequestDto,
): Promise<AssignmentDto> {
  return apiRequest<AssignmentDto>(`/study/assignments/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteAssignment(id: string): Promise<void> {
  return apiRequest<void>(`/study/assignments/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function createExam(body: ExamRequestDto): Promise<ExamDto> {
  return apiRequest<ExamDto>('/study/exams', { method: 'POST', body });
}

export function updateExam(id: string, body: ExamRequestDto): Promise<ExamDto> {
  return apiRequest<ExamDto>(`/study/exams/${encodeURIComponent(id)}`, { method: 'PUT', body });
}

export function deleteExam(id: string): Promise<void> {
  return apiRequest<void>(`/study/exams/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function createBlock(body: BlockRequestDto): Promise<BlockDto> {
  return apiRequest<BlockDto>('/study/blocks', { method: 'POST', body });
}

export function updateBlock(id: string, body: BlockRequestDto): Promise<BlockDto> {
  return apiRequest<BlockDto>(`/study/blocks/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteBlock(id: string): Promise<void> {
  return apiRequest<void>(`/study/blocks/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
