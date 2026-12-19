import { debounce, form, validateStandardSchema } from '@angular/forms/signals';
import { computed, Signal, signal } from '@angular/core';
import { Role } from '@jellyblog/frontend/util';
import { UsersRequest } from '@jellyblog/frontend/users/data-access';
import { usersRequestSchema } from 'api-interfaces';

export type UsersFilterForm = ReturnType<typeof createUsersFilterForm>;

export type UsersFilterFormValue = ReturnType<ReturnType<UsersFilterForm>['value']>;

export function createUsersFilterForm() {
  return form(
    signal({
      roles: [] as Role[],
      search: '',
    }),
    (schemaPath) => {
      debounce(schemaPath, 1000);
      validateStandardSchema(schemaPath.search, usersRequestSchema.shape.search);
    },
  );
}

export function usersFilterFormToCriteria({form}: { form: UsersFilterForm }): Signal<UsersRequest> {
  return computed(() => {
    const formValue = form().value();
    return {
      roles: formValue.roles?.length ? formValue.roles : undefined,
      search: formValue.search || undefined,
    };
  });
}

export function applyCriteriaToUsersFilterForm({form, criteria}: { form: UsersFilterForm; criteria: UsersRequest }) {
  form().value.set({
    search: criteria.search || '',
    roles: criteria.roles || [],
  });
  return form;
}
