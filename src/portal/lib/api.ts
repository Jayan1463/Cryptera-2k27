export interface ApiResult<T = unknown> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}

export async function api<T = unknown>(
  path: string,
  init: RequestInit = {},
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      ...init,
      credentials: 'include',
      headers: {
        ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...init.headers,
      },
    });

    let data: T | null = null;
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      data = await response.json() as T;
    } else {
      const text = await response.text();
      if (text) data = { error: text } as T;
    }

    const error =
      !response.ok
        ? (data && typeof data === 'object' && 'error' in data
            ? String((data as { error?: unknown }).error)
            : `Request failed (${response.status})`)
        : null;

    return { ok: response.ok, status: response.status, data, error };
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      error: 'Unable to reach the server. Check your connection.',
    };
  }
}
