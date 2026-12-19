import { signal } from '@angular/core';
import { form, validateStandardSchema } from '@angular/forms/signals';
import { customAlphabet } from 'nanoid';
import { emptyToNull } from '@jellyblog/frontend/util';
import { Attachment, CreatePostRequest, createPostRequestSchema } from 'api-interfaces';
import { PostContentType } from '@jellyblog/frontend/posts/data-access';
import { PostResponse, PostStatus, PostVisibility } from '@jellyblog/frontend/posts/data-access';

/** Модель формы: редактируемые поля + server-controlled поля для отображения. */
export interface PostFormModel {
  id: string;
  author: string;
  thumbnailUrl: string;
  slug: string;
  title: string;
  annotation: string;
  content: string;
  contentType: PostContentType;
  tags: string[];
  attachments: Attachment[];
  status: PostStatus;
  visibility: PostVisibility;
  createdAt: string | null;
}

export type PostForm = ReturnType<typeof createPostForm>;

// nanoid() по умолчанию даёт 21 символ с '-' и '_' — бэк принимает только 8–10 alphanumeric.
const generateId = customAlphabet(
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
  10,
);

export function createPostId(): string {
  return generateId();
}

export function createPostForm({ defaultAuthor = '' }: { defaultAuthor?: string } = {}) {
  const model = signal<PostFormModel>({
    id: createPostId(),
    author: defaultAuthor,
    thumbnailUrl: '',
    slug: '',
    title: '',
    annotation: '',
    content: '',
    contentType: 'md',
    tags: [],
    attachments: [],
    status: 'draft',
    visibility: 'private',
    createdAt: null,
  });

  return form(model, (path) => {
    const request = createPostRequestSchema.shape;

    validateStandardSchema(path.author, emptyToNull(request.author));
    validateStandardSchema(path.thumbnailUrl, emptyToNull(request.thumbnailUrl));
    validateStandardSchema(path.slug, request.slug);
    validateStandardSchema(path.title, request.title);
    validateStandardSchema(path.annotation, emptyToNull(request.annotation));
    validateStandardSchema(path.content, request.content);
    validateStandardSchema(path.tags, request.tags);
  });
}

/**
 * Залить дто в форму. После вызова форма в pristine/touched=false —
 * считается «сохранённым» состоянием.
 */
export function applyDtoToForm({
  form: postForm,
  dto,
}: {
  form: PostForm;
  dto: PostResponse;
}): PostForm {
  postForm().reset({
    id: dto.id,
    author: dto.author ?? '',
    thumbnailUrl: dto.thumbnail_url ?? '',
    slug: dto.slug,
    title: dto.title,
    annotation: dto.annotation ?? '',
    content: dto.content,
    contentType: dto.content_type,
    tags: [...dto.tags],
    // Вложения не редактируются в UI, но должны быть отправлены обратно при Save.
    attachments: dto.attachments.map((attachment) => ({ ...attachment })),
    status: dto.status,
    visibility: dto.visibility,
    createdAt: dto.created_at,
  });
  return postForm;
}

export function applyFormValueToDto({
  formValue,
}: {
  formValue: PostFormModel;
}): CreatePostRequest {
  return {
    id: formValue.id,
    ...(formValue.author ? { author: formValue.author } : {}),
    ...(formValue.thumbnailUrl ? { thumbnailUrl: formValue.thumbnailUrl } : {}),
    slug: formValue.slug,
    title: formValue.title,
    ...(formValue.annotation ? { annotation: formValue.annotation } : {}),
    content: formValue.content,
    contentType: formValue.contentType,
    // Копируем массивы без внутренних свойств signal forms и пустых полей вложений.
    tags: [...formValue.tags],
    attachments: formValue.attachments.map((attachment) => ({
      id: attachment.id,
      url: attachment.url,
      label: attachment.label,
      ...(attachment.description ? { description: attachment.description } : {}),
      ...(attachment.size !== undefined ? { size: attachment.size } : {}),
      ...(attachment.contentType ? { contentType: attachment.contentType } : {}),
    })),
  };
}
