import type { UserWithRoles } from '../modules/users/users.service';

// @types/passport declares `interface User {}` (empty); augment it with the
// app's user shape so `req.user` is typed everywhere.
declare global {
  namespace Express {
    interface User {
      id: string;
      login: string;
      passwordHash: string;
      fullName: string | null;
      birthDate: string | null;
      location: string | null;
      avatarUrl: string | null;
      about: string | null;
      createdAt: Date;
      updatedAt: Date;
      roles: string[];
    }
  }
}

export {};