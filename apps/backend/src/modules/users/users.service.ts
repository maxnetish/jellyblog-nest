import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { Role, User, UserRole } from '@jellyblog/database';
import { nanoid } from 'nanoid';
import { ApiException } from '../../common/api-exception';
import type { UserResponse, UsersRequest, UsersResponse } from 'api-interfaces';

export type UserWithRoles = User & { roles: string[] };

export interface ProfileUpdate {
  fullName?: string | null;
  birthDate?: string | null;
  location?: string | null;
  avatarUrl?: string | null;
  about?: string | null;
}

export const toUserResponse = (user: UserWithRoles): UserResponse => ({
  id: user.id,
  login: user.login,
  roles: user.roles,
  full_name: user.fullName,
  birth_date: user.birthDate,
  location: user.location,
  avatar_url: user.avatarUrl,
  about: user.about,
  created_at: user.createdAt.toISOString(),
  updated_at: user.updatedAt.toISOString(),
});

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  private static readonly SORT_COLUMNS = {
    login: 'u.login',
    created_at: 'u.createdAt',
    updated_at: 'u.updatedAt',
  } as const;

  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Role)
    private readonly roles: Repository<Role>,
    @InjectRepository(UserRole)
    private readonly userRoles: Repository<UserRole>,
    private readonly dataSource: DataSource,
  ) {}

  async create(login: string, passwordHash: string, roleNames: string[]): Promise<UserWithRoles> {
    const user = await this.users.save(
      this.users.create({ id: nanoid(), login, passwordHash }),
    );
    await this.insertRoles(user.id, roleNames);
    return { ...user, roles: roleNames };
  }

  async findByLogin(login: string): Promise<UserWithRoles | null> {
    const user = await this.users.findOne({ where: { login } });
    return this.withRoles(user);
  }

  async findById(id: string): Promise<UserWithRoles | null> {
    const user = await this.users.findOne({ where: { id } });
    return this.withRoles(user);
  }

  async list(query: UsersRequest): Promise<UsersResponse> {
    const qb = this.users.createQueryBuilder('u');

    if (query.search) {
      qb.andWhere('u.login ILIKE :search', { search: `%${query.search}%` });
    }

    if (query.roles?.length) {
      qb.andWhere(
        `EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                 WHERE ur.user_id = u.id AND r.name IN (:...roles))`,
        { roles: query.roles },
      );
    }

    const total = await qb.getCount();
    const rows = await qb
      .orderBy(UsersService.SORT_COLUMNS[query.sort_by], query.sort_dir.toUpperCase() as 'ASC' | 'DESC')
      .skip((query.page - 1) * query.per_page)
      .take(query.per_page)
      .getMany();

    const rolesByUser = new Map<string, string[]>();
    if (rows.length) {
      const assignments = await this.userRoles.find({
        where: { userId: In(rows.map((u) => u.id)) },
        relations: { role: true },
      });
      for (const assignment of assignments) {
        const roles = rolesByUser.get(assignment.userId) ?? [];
        rolesByUser.set(assignment.userId, [...roles, assignment.role.name]);
      }
    }

    return {
      content: rows.map((u) => toUserResponse({ ...u, roles: rolesByUser.get(u.id) ?? [] })),
      pagination: {
        page: query.page,
        per_page: query.per_page,
        total,
        total_pages: Math.ceil(total / query.per_page),
        sort_by: query.sort_by,
        sort_dir: query.sort_dir,
      },
    };
  }

  async updatePassword(id: string, passwordHash: string): Promise<void> {
    await this.users.update({ id }, { passwordHash });
  }

  /** Full profile replacement: omitted or null fields are cleared. */
  async updateProfile(id: string, update: ProfileUpdate): Promise<UserWithRoles> {
    const result = await this.users.update(
      { id },
      {
        fullName: update.fullName ?? null,
        birthDate: update.birthDate ?? null,
        location: update.location ?? null,
        avatarUrl: update.avatarUrl ?? null,
        about: update.about ?? null,
      },
    );
    if (!result.affected) {
      throw new ApiException(400, 'USER_NOT_FOUND', 'user not found');
    }
    return this.findByIdRequired(id);
  }

  /** Replaces all roles; enforces the "at least one admin remains" invariant. */
  async setRoles(userId: string, roleNames: string[]): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await manager.delete(UserRole, { userId });
      await this.insertRoles(userId, roleNames, manager);
      if (!roleNames.includes('admin') && (await this.countAdmins(manager)) === 0) {
        throw new ApiException(400, 'LAST_ADMIN', 'cannot remove the last admin');
      }
    });
  }

  /** Deletes the user; rejects removing the last admin. */
  async delete(userId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const wasAdmin = await this.userHasRole(manager, userId, 'admin');
      const result = await manager.delete(User, { id: userId });
      if (!result.affected) {
        throw new ApiException(400, 'USER_NOT_FOUND', 'user not found');
      }
      if (wasAdmin && (await this.countAdmins(manager)) === 0) {
        throw new ApiException(400, 'LAST_ADMIN', 'cannot remove the last admin');
      }
    });
  }

  async hasRole(roleName: string): Promise<boolean> {
    const role = await this.roles.findOne({ where: { name: roleName } });
    if (!role) return false;
    const count = await this.userRoles.count({ where: { roleId: role.id } });
    return count > 0;
  }

  /** Creates the first admin if none exists (ADMIN_LOGIN/ADMIN_PASSWORD env). */
  async bootstrapAdmin(login: string, passwordHash: string): Promise<void> {
    if (await this.hasRole('admin')) {
      this.logger.log('Admin bootstrap skipped, an admin user already exists');
      return;
    }
    await this.create(login, passwordHash, ['admin']);
    this.logger.log(`Admin bootstrap created user '${login}'`);
  }

  private async findByIdRequired(id: string): Promise<UserWithRoles> {
    const user = await this.findById(id);
    if (!user) {
      throw new ApiException(400, 'USER_NOT_FOUND', 'user not found');
    }
    return user;
  }

  private async withRoles(user: User | null): Promise<UserWithRoles | null> {
    if (!user) return null;
    const assignments = await this.userRoles.find({
      where: { userId: user.id },
      relations: { role: true },
    });
    return { ...user, roles: assignments.map((a) => a.role.name) };
  }

  private async insertRoles(userId: string, roleNames: string[], manager?: EntityManager): Promise<void> {
    const run = manager ? manager.getRepository(UserRole) : this.userRoles;
    for (const name of roleNames) {
      const role = manager
        ? await manager.findOne(Role, { where: { name } })
        : await this.roles.findOne({ where: { name } });
      if (!role) {
        throw new ApiException(400, 'VALIDATION_ERROR', `unknown role: ${name}`, [
          { field: 'roles', message: `unknown role: ${name}` },
        ]);
      }
      await run.insert({ userId, roleId: role.id });
    }
  }

  private async userHasRole(manager: EntityManager, userId: string, roleName: string): Promise<boolean> {
    const role = await manager.findOne(Role, { where: { name: roleName } });
    if (!role) return false;
    const count = await manager.getRepository(UserRole).count({ where: { userId, roleId: role.id } });
    return count > 0;
  }

  private async countAdmins(manager: EntityManager): Promise<number> {
    const adminRole = await manager.findOne(Role, { where: { name: 'admin' } });
    if (!adminRole) return 0;
    return manager.getRepository(UserRole).count({ where: { roleId: adminRole.id } });
  }
}