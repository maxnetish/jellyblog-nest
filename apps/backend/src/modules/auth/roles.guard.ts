import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { ApiException } from '../../common/api-exception';

export const ROLES_KEY = 'roles';

export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const required: string[] | undefined = Reflect.getMetadata(ROLES_KEY, context.getHandler());
    if (!required?.length) {
      return true;
    }
    const { user } = context.switchToHttp().getRequest();
    if (!user) {
      throw new ApiException(401, 'NOT_AUTHENTICATED', 'not authenticated');
    }
    if (!required.some((role) => user.roles?.includes(role))) {
      throw new ApiException(403, 'FORBIDDEN', 'admin role required');
    }
    return true;
  }
}