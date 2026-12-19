import { signal } from '@angular/core';
import { form, validateStandardSchema } from '@angular/forms/signals';
import { emptyToNull, emptyToUndefined } from '@jellyblog/frontend/util';
import { createS3ConfigRequestSchema, updateS3ConfigRequestSchema } from 'api-interfaces';
import {
  CreateS3ConfigRequest,
  S3ConfigResponse,
  UpdateS3ConfigRequest,
} from '@jellyblog/frontend/filestorage/data-access';

/**
 * Поля формы — ровно поля запроса на создание, нормализованные к строкам
 * (пустая строка означает "значение не задано").
 */
export type S3ConfigFormModel = Record<keyof CreateS3ConfigRequest, string>;

export type S3ConfigEditForm = ReturnType<typeof createS3ConfigForm>;

export function createS3ConfigForm() {
  const model = signal<S3ConfigFormModel>({
    config_name: '',
    s3_access_key: '',
    s3_access_secret: '',
    s3_endpoint: '',
    s3_region: '',
    s3_bucket: '',
    s3_public_end_point: '',
  });

  return form(model, (schemaPath) => {
    const request = createS3ConfigRequestSchema.shape;

    // Имя конфига можно не задавать — как в Go-версии формы.
    validateStandardSchema(
      schemaPath.config_name,
      emptyToUndefined(updateS3ConfigRequestSchema.shape.config_name),
    );
    validateStandardSchema(schemaPath.s3_access_key, request.s3_access_key);
    validateStandardSchema(schemaPath.s3_access_secret, request.s3_access_secret);
    validateStandardSchema(schemaPath.s3_endpoint, emptyToNull(request.s3_endpoint));
    validateStandardSchema(schemaPath.s3_region, emptyToNull(request.s3_region));
    validateStandardSchema(schemaPath.s3_bucket, request.s3_bucket);
    validateStandardSchema(schemaPath.s3_public_end_point, request.s3_public_end_point);
  });
}

/**
 * Залить дто в форму.
 * После вызова форма в pristine/touched=false — считается "сохранённым" состоянием.
 */
export function applyDtoToForm({
  form: s3Form,
  dto,
}: {
  form: S3ConfigEditForm;
  dto: S3ConfigResponse;
}): S3ConfigEditForm {
  s3Form().reset({
    config_name: dto.config_name || '',
    s3_access_key: dto.s3_access_key || '',
    s3_access_secret: dto.s3_access_secret || '',
    s3_endpoint: dto.s3_endpoint || '',
    s3_region: dto.s3_region || '',
    s3_bucket: dto.s3_bucket || '',
    s3_public_end_point: dto.s3_public_end_point || '',
  });
  return s3Form;
}

export function applyFormValueToDtoForCreate({
  formValue,
}: {
  formValue: S3ConfigFormModel;
}): CreateS3ConfigRequest {
  return {
    ...formValue,
    s3_endpoint: formValue.s3_endpoint || null,
    s3_region: formValue.s3_region || null,
  };
}

export function applyFormValueToDtoForUpdate({
  formValue,
}: {
  formValue: S3ConfigFormModel;
}): UpdateS3ConfigRequest {
  return {
    // Пустые строки не отправляем: omitted-поле сервер оставляет без изменений.
    config_name: formValue.config_name || undefined,
    s3_access_key: formValue.s3_access_key || undefined,
    s3_access_secret: formValue.s3_access_secret || undefined,
    s3_endpoint: formValue.s3_endpoint || null,
    s3_region: formValue.s3_region || null,
    s3_bucket: formValue.s3_bucket || undefined,
    s3_public_end_point: formValue.s3_public_end_point || undefined,
  };
}
