const BASE_URL = 'https://www.reddit.com/';

export interface ApiResult {
    /** True only for a 2xx response that isn't a rate-limit error in disguise. */
    ok: boolean;
    /** HTTP status, or 0 if the request never got a response (network error). */
    status: number;
    data?: any;
    rateLimited: boolean;
    /** How long Reddit asked us to wait before retrying, if it said. */
    retryAfterMs?: number;
    rateLimitRemaining?: number;
    rateLimitResetMs?: number;
}

function parseNumberHeader(response: Response, name: string): number | undefined {
    const value = parseFloat(response.headers.get(name) ?? '');
    return isNaN(value) ? undefined : value;
}

/**
 * Old-style Reddit endpoints (editusertext, del) can answer HTTP 200 with a
 * rate-limit error inside the body instead of a 429.
 *
 * The body can't just be searched for "RATELIMIT": with renderstyle=html,
 * a *successful* response is a list of jQuery commands that also hides the
 * form's error spans, including ".error.RATELIMIT.field-ratelimit". Only a
 * RATELIMIT error that is shown, or listed as an error, counts.
 */
export function looksRateLimited(data: any): boolean {
    if (data === undefined || data === null || typeof data !== 'object' || data.success === true) {
        return false;
    }

    // api_type=json style: {"json": {"errors": [["RATELIMIT", "message", "ratelimit"]]}}
    const errors = data.json?.errors;
    if (Array.isArray(errors) && errors.some((error: any) => Array.isArray(error) && error[0] === 'RATELIMIT')) {
        return true;
    }

    // jQuery style: [from, to, "call", [".error.RATELIMIT.field-ratelimit"]]
    // followed by [to, next, "attr", "show"] when the error is displayed.
    const commands = data.jquery;
    if (Array.isArray(commands)) {
        for (let i = 0; i < commands.length - 1; i++) {
            const [, , kind, args] = commands[i] ?? [];
            const selector = Array.isArray(args) ? args[0] : undefined;
            if (kind === 'call' && typeof selector === 'string' && selector.indexOf('.error.RATELIMIT') !== -1) {
                const [, , nextKind, nextName] = commands[i + 1] ?? [];
                if (nextKind === 'attr' && nextName === 'show') {
                    return true;
                }
            }
        }
    }

    const text = JSON.stringify(data);
    return text.indexOf('doing that too much') !== -1 || text.indexOf('doing that a lot') !== -1;
}

async function request(path: string, init: RequestInit): Promise<ApiResult> {
    let response: Response;
    try {
        response = await fetch(`${BASE_URL}${path}`, { credentials: 'include', ...init });
    } catch (error) {
        console.error(`Request to ${path} failed: ${error}`);
        return { ok: false, status: 0, rateLimited: false };
    }

    let data: any;
    try {
        data = await response.json();
    } catch {
        data = undefined;
    }

    const rateLimited = response.status === 429 || looksRateLimited(data);
    const retryAfter = parseNumberHeader(response, 'retry-after');
    const reset = parseNumberHeader(response, 'x-ratelimit-reset');
    const result: ApiResult = {
        ok: response.ok && !rateLimited,
        status: response.status,
        data,
        rateLimited,
        retryAfterMs: retryAfter !== undefined ? retryAfter * 1000
            : rateLimited && reset !== undefined ? reset * 1000
            : undefined,
        rateLimitRemaining: parseNumberHeader(response, 'x-ratelimit-remaining'),
        rateLimitResetMs: reset !== undefined ? reset * 1000 : undefined,
    };
    if (!result.ok) {
        console.warn(`Request to ${path} failed with status ${response.status}${rateLimited ? ' (rate limited)' : ''}`, data);
    }
    return result;
}

function get(path: string): Promise<ApiResult> {
    return request(path, { method: 'GET', headers: { 'Accept': '*/*' } });
}

type FormFields = Record<string, string>;

function post(path: string, data: FormFields, uh: string): Promise<ApiResult> {
    return request(path, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'X-Modhash': uh,
        },
        body: new URLSearchParams(data).toString(),
    });
}

export const networkRequests = {
    getUserDetails: (): Promise<ApiResult> => get('api/me.json'),

    getComments: (username: string, queryString: string = ''): Promise<ApiResult> =>
        get(`user/${username}/comments/.json${queryString}`),

    getPosts: (username: string, queryString: string = ''): Promise<ApiResult> =>
        get(`user/${username}/submitted/.json${queryString}`),

    editComment: (data: FormFields, uh: string): Promise<ApiResult> => post('api/editusertext', data, uh),

    deleteRedditThing: (data: FormFields, uh: string): Promise<ApiResult> => post('api/del', data, uh),
};
