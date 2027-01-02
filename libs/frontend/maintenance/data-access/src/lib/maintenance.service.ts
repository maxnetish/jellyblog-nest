import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_URL } from '@jellyblog/frontend/util';
import { CleanupRefreshTokensResponse } from 'api-interfaces';

@Injectable({
  providedIn: 'root',
})
export class MaintenanceService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_URL}/maintenance`;

  dumpUrl() {
    return `${this.baseUrl}/dump`;
  }

  deleteExpiredRefreshTokens() {
    return this.http.delete<CleanupRefreshTokensResponse>(
      `${this.baseUrl}/refresh-tokens/expired`,
    );
  }
}