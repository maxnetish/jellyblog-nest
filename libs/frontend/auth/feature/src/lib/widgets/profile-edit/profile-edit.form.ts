import { signal } from '@angular/core';
import { TuiDay } from '@taiga-ui/cdk/date-time';
import { form, validateStandardSchema } from '@angular/forms/signals';
import { emptyToUndefined, User } from '@jellyblog/frontend/util';
import { UpdateProfileRequest, updateProfileRequestSchema } from 'api-interfaces';

export interface ProfileModel {
  fullName: string;
  birthDate: TuiDay | null;
  location: string;
  avatarUrl: string;
  about: string;
}

export type ProfileForm = ReturnType<typeof createProfileForm>;

/** Parse backend ISO date string into TuiDay. */
function parseDate(raw: string | null | undefined): TuiDay | null {
  if (!raw) return null;
  const [y, m, d] = raw.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new TuiDay(y, m - 1, d);
}

/** Format TuiDay to backend ISO date string. */
function formatDate(td: TuiDay | null): string | null {
  if (!td) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${td.year}-${pad(td.month + 1)}-${pad(td.day)}`;
}

export function createProfileForm() {
  const model = signal<ProfileModel>({
    fullName: '',
    birthDate: null,
    location: '',
    avatarUrl: '',
    about: '',
  });

  return form(model, (schemaPath) => {
    const request = updateProfileRequestSchema.shape;

    validateStandardSchema(schemaPath.fullName, emptyToUndefined(request.full_name));
    validateStandardSchema(schemaPath.location, emptyToUndefined(request.location));
    validateStandardSchema(schemaPath.avatarUrl, emptyToUndefined(request.avatar_url));
    validateStandardSchema(schemaPath.about, emptyToUndefined(request.about));
  });
}

/**
 * Залить дто в форму.
 * После вызова форма в pristine/touched=false — считается "сохранённым" состоянием.
 */
export function applyDtoToForm({ profileForm, dto }: { profileForm: ProfileForm; dto: User }) {
  profileForm().reset({
    fullName: dto.full_name || '',
    birthDate: parseDate(dto.birth_date),
    location: dto.location || '',
    avatarUrl: dto.avatar_url || '',
    about: dto.about || '',
  });
  return profileForm;
}

/** Собрать UpdateProfileRequest: пустые поля опускаются, чтобы сервер их очистил. */
export function applyFormValueToDto({
  profileFormValue,
  profileUpdateDto,
}: {
  profileFormValue: ReturnType<ReturnType<ProfileForm>['value']>;
  profileUpdateDto: UpdateProfileRequest;
}): UpdateProfileRequest {
  return {
    ...profileUpdateDto,
    full_name: profileFormValue.fullName || undefined,
    birth_date: formatDate(profileFormValue.birthDate) || undefined,
    location: profileFormValue.location || undefined,
    avatar_url: profileFormValue.avatarUrl || undefined,
    about: profileFormValue.about || undefined,
  };
}
