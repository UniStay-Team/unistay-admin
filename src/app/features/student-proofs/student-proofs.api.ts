import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { apiUrl } from '../../core/api.config';
import { Page } from '../../core/api.types';

// ProofResponse из unistay-api (VerificationService.cs). Имя файла сервер не раскрывает.
export interface StudentProof {
  id: number;
  student_id: number;
  student_name: string;
  university: string;
  status: string;
  reason: string | null;
  submitted_at: string;
  decided_at: string | null;
  valid_until: string | null;
  document_available: boolean;
}

export type ProofDecision = 'approve' | 'reject';

@Injectable({ providedIn: 'root' })
export class StudentProofsApi {
  private readonly http = inject(HttpClient);

  waiting(page: number): Observable<Page<StudentProof>> {
    const params = new HttpParams().set('status', 'under_review').set('page', page);
    return this.http.get<Page<StudentProof>>(apiUrl('admin/student-proofs/'), { params });
  }

  // Документ читается только с Bearer-токеном, поэтому обычная ссылка не подходит.
  document(id: number): Observable<Blob> {
    return this.http.get(apiUrl(`admin/student-proofs/${id}/document/`), { responseType: 'blob' });
  }

  decide(id: number, decision: ProofDecision, reason: string | null): Observable<StudentProof> {
    return this.http.post<StudentProof>(apiUrl(`admin/student-proofs/${id}/decision/`), { decision, reason });
  }
}
