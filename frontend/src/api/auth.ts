import { request } from './http';
import type { Session } from './types';

export async function signIn(username: string, password: string): Promise<Session> {
  const { data } = await request<{ data: Session }>('/auth/login', {
    method: 'POST',
    body: { username, password },
  });
  return data;
}
