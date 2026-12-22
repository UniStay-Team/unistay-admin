import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { MessageModule } from 'primeng/message';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TextareaModule } from 'primeng/textarea';
import { Subscription } from 'rxjs';

import { errorMessage } from '../../core/api-error';
import { PAGE_SIZE, pagedList } from '../../core/paged-list';
import { Avatar } from '../../shared/avatar';
import { EmptyState } from '../../shared/empty-state';
import { PageHeader } from '../../shared/page-header';
import { ProofDecision, StudentProof, StudentProofsApi } from './student-proofs.api';

@Component({
  selector: 'app-student-proofs-page',
  imports: [
    DatePipe,
    FormsModule,
    ButtonModule,
    DialogModule,
    MessageModule,
    TableModule,
    TextareaModule,
    Avatar,
    EmptyState,
    PageHeader,
  ],
  templateUrl: './student-proofs.page.html',
  styles: `
    .document {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 16rem;
      margin-bottom: 1rem;
      border: 1px solid var(--p-content-border-color);
      border-radius: 8px;
      overflow: hidden;
    }
    .document img {
      max-width: 100%;
      max-height: 55vh;
    }
    .document iframe {
      width: 100%;
      height: 55vh;
      border: 0;
    }
    label {
      display: block;
      margin-bottom: 0.375rem;
    }
    textarea {
      width: 100%;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
      margin-top: 1rem;
    }
  `,
})
export class StudentProofsPage {
  private readonly api = inject(StudentProofsApi);
  private readonly sanitizer = inject(DomSanitizer);
  private objectUrl: string | null = null;
  private loading: Subscription | null = null;

  readonly pageSize = PAGE_SIZE;
  readonly list = pagedList<StudentProof>((page) => this.api.waiting(page));
  readonly count = computed(() => (this.list.error() ? null : this.list.count()));

  readonly selected = signal<StudentProof | null>(null);
  readonly document = signal<{ url: SafeResourceUrl; pdf: boolean } | null>(null);
  readonly reason = signal('');
  readonly saving = signal(false);
  readonly actionError = signal<string | null>(null);
  readonly canReject = computed(() => this.reason().trim().length > 0);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.close());
  }

  onLazyLoad(event: TableLazyLoadEvent): void {
    this.list.load(Math.floor((event.first ?? 0) / PAGE_SIZE) + 1);
  }

  open(proof: StudentProof): void {
    this.close();
    this.selected.set(proof);
    this.loading = this.api.document(proof.id).subscribe({
      next: (blob) => {
        // Адрес blob: создан здесь и живёт только до закрытия окна.
        this.objectUrl = URL.createObjectURL(blob);
        this.document.set({
          url: this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl),
          pdf: blob.type === 'application/pdf',
        });
      },
      error: (err: unknown) => this.actionError.set(errorMessage(err)),
    });
  }

  decide(decision: ProofDecision): void {
    const proof = this.selected();
    // Решение возможно только после показа документа; отказ — только с причиной.
    if (!proof || !this.document() || this.saving() || (decision === 'reject' && !this.canReject())) return;
    this.saving.set(true);
    this.actionError.set(null);
    this.api.decide(proof.id, decision, decision === 'reject' ? this.reason().trim() : null).subscribe({
      next: () => {
        this.close();
        this.list.reload();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.actionError.set(errorMessage(err));
      },
    });
  }

  close(): void {
    this.loading?.unsubscribe();
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
    this.selected.set(null);
    this.document.set(null);
    this.reason.set('');
    this.saving.set(false);
    this.actionError.set(null);
  }
}
