import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { apiUrl } from '../../core/api.config';
import { StudentProof } from './student-proofs.api';
import { StudentProofsPage } from './student-proofs.page';

const proof: StudentProof = {
  id: 7,
  student_id: 3,
  student_name: 'Synthetic Student',
  university: 'AITU',
  status: 'under_review',
  reason: null,
  submitted_at: '2026-12-22T10:00:00Z',
  decided_at: null,
  valid_until: null,
  document_available: true,
};

describe('StudentProofsPage', () => {
  let http: HttpTestingController;
  let page: StudentProofsPage;

  beforeEach(() => {
    URL.createObjectURL = () => 'blob:synthetic';
    URL.revokeObjectURL = () => undefined;
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    page = TestBed.runInInjectionContext(() => new StudentProofsPage());
  });
  afterEach(() => http.verify());

  function open(): void {
    page.open(proof);
    http.expectOne(apiUrl('admin/student-proofs/7/document/')).flush(new Blob(['x'], { type: 'image/jpeg' }));
  }

  it('asks the server only for proofs that wait for a decision', () => {
    page.onLazyLoad({ first: 20 });
    http
      .expectOne(apiUrl('admin/student-proofs/') + '?status=under_review&page=2')
      .flush({ count: 0, next: null, previous: null, results: [] });
  });

  it('does not send a rejection without a reason', () => {
    open();
    page.reason.set('   ');
    page.decide('reject');
    http.expectNone(apiUrl('admin/student-proofs/7/decision/'));
  });

  it('sends the trimmed reason, closes the window and reloads the queue', () => {
    open();
    page.reason.set(' Photo is not readable ');
    page.decide('reject');
    const request = http.expectOne(apiUrl('admin/student-proofs/7/decision/'));
    expect(request.request.body).toEqual({ decision: 'reject', reason: 'Photo is not readable' });
    request.flush({ ...proof, status: 'rejected' });
    expect(page.selected()).toBeNull();
    http.expectOne((r) => r.url === apiUrl('admin/student-proofs/')).flush({ count: 0, next: null, previous: null, results: [] });
  });

  it('cannot approve before the document is shown', () => {
    page.open(proof);
    page.decide('approve');
    http.expectNone(apiUrl('admin/student-proofs/7/decision/'));
    http.expectOne(apiUrl('admin/student-proofs/7/document/')).flush(new Blob(['x']));
  });

  it('keeps the window open and shows the error when another moderator was faster', () => {
    open();
    page.decide('approve');
    http
      .expectOne(apiUrl('admin/student-proofs/7/decision/'))
      .flush({ error: { status: 409, details: 'Решение уже принято.' } }, { status: 409, statusText: 'Conflict' });
    expect(page.selected()).toEqual(proof);
    expect(page.actionError()).toBe('Решение уже принято.');
  });
});
