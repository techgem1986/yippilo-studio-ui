import type {
  LoginRequest,
  PageResponse,
  ProblemDetails,
  SessionResponse,
  SystemInfo,
  UserDto,
  WorkspaceDto,
} from './contracts';

/** Error surfaced when an HTTP-mode caller invokes an operation that is not migrated yet. */
export class HttpTransportError extends Error {
  readonly code = 'NOT_MIGRATED';

  constructor(operation: string) {
    super(`HTTP transport: "${operation}" is not implemented yet. Switch VITE_API_MODE=mock to use the prototype mock.`);
    this.name = 'HttpTransportError';
  }
}

/** Error parsed from an RFC 9457 problem+json response. Backend errors are never hidden. */
export class HttpApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  readonly errors: string[];

  constructor(problem: Partial<ProblemDetails> & { status: number; message: string }) {
    super(problem.message);
    this.name = 'HttpApiError';
    this.status = problem.status;
    this.code = problem.code ?? 'HTTP_ERROR';
    this.requestId = problem.requestId ?? null;
    this.errors = problem.errors ?? [];
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
};

const CSRF_COOKIE = 'XSRF-TOKEN';
const CSRF_HEADER = 'X-XSRF-TOKEN';

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  const found = document.cookie.split('; ').find((part) => part.startsWith(prefix));
  return found ? decodeURIComponent(found.slice(prefix.length)) : null;
}

/**
 * Minimal typed client for the reviewed /api/v1 contract. It relies on the HttpOnly session
 * cookie (`credentials: 'include'`) and echoes the readable XSRF-TOKEN cookie as X-XSRF-TOKEN on
 * unsafe methods. Errors are decoded from application/problem+json so callers can surface the
 * backend code and request id.
 */
export class YippiloHttpClient {
  constructor(private readonly baseUrl: string = '') {}

  systemInfo(): Promise<SystemInfo> {
    return this.request<SystemInfo>('/api/v1/system/info');
  }

  session(): Promise<SessionResponse> {
    return this.request<SessionResponse>('/api/v1/auth/session');
  }

  login(email: string, password: string): Promise<SessionResponse> {
    const body: LoginRequest = { email, password };
    return this.request<SessionResponse>('/api/v1/auth/login', { method: 'POST', body });
  }

  logout(): Promise<void> {
    return this.request<void>('/api/v1/auth/logout', { method: 'POST' });
  }

  me(): Promise<UserDto> {
    return this.request<UserDto>('/api/v1/users/me');
  }

  listWorkspaces(): Promise<PageResponse<WorkspaceDto>> {
    return this.request<PageResponse<WorkspaceDto>>('/api/v1/workspaces');
  }

  updateWorkspace(
    id: string,
    patch: Partial<Pick<WorkspaceDto, 'name' | 'timezone' | 'currency'>>,
  ): Promise<WorkspaceDto> {
    return this.request<WorkspaceDto>(`/api/v1/workspaces/${id}`, { method: 'PUT', body: patch });
  }

  /** Explicit failure for operations that have not been migrated to the HTTP transport yet. */
  notMigrated(operation: string): never {
    throw new HttpTransportError(operation);
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const method = options.method ?? 'GET';
    const headers: Record<string, string> = { Accept: 'application/json' };
    let body: string | undefined;
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.body);
    }

    if (method !== 'GET') {
      let token = readCookie(CSRF_COOKIE);
      if (!token) {
        await this.fetchCsrfToken();
        token = readCookie(CSRF_COOKIE);
      }
      if (token) headers[CSRF_HEADER] = token;
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body,
      credentials: 'include',
    });

    if (!response.ok) {
      throw await toApiError(response);
    }
    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  /** Forces CSRF cookie issuance through the public session endpoint. */
  private async fetchCsrfToken(): Promise<void> {
    await fetch(`${this.baseUrl}/api/v1/auth/session`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      credentials: 'include',
    });
  }
}

async function toApiError(response: Response): Promise<HttpApiError> {
  let problem: Partial<ProblemDetails> | null = null;
  try {
    if ((response.headers.get('content-type') ?? '').includes('json')) {
      problem = (await response.json()) as Partial<ProblemDetails>;
    }
  } catch {
    problem = null;
  }
  return new HttpApiError({
    status: response.status,
    code: problem?.code,
    requestId: problem?.requestId,
    errors: problem?.errors,
    message:
      problem?.detail ??
      problem?.title ??
      `Backend request failed with HTTP ${response.status}`,
  });
}
