import { api } from '../../../lib/axios';
import type { AuthSession } from '../schemas/authSchema';
export const authService = {
  login: (values: { email: string; password: string }) =>
    api.post<AuthSession>('/auth/login', values).then((r) => r.data),
  register: (values: { name: string; email: string; password: string }) =>
    api.post<AuthSession>('/auth/register', values).then((r) => r.data),
  logout: () => api.post('/auth/logout'),
};
