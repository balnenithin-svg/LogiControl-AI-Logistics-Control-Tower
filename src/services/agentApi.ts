import { getClientAuthHeader, getSupabaseClient } from './supabase';

const API_BASE = (import.meta.env.VITE_AGENT_API_URL || '').trim().replace(/\/+$/, '');

type AgentApiPayload = Record<string, unknown>;

const getApiUrl = (path: string): string => {
  if (!API_BASE) {
    throw new Error('VITE_AGENT_API_URL is not configured.');
  }
  return `${API_BASE}${path}`;
};

const parseResponse = async (response: Response): Promise<AgentApiPayload> => {
  const raw = await response.text();
  let payload: AgentApiPayload = {};
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        payload = parsed as AgentApiPayload;
      } else {
        throw new Error('The Agent API returned an invalid response.');
      }
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error('The Agent API returned an invalid response.');
      }
      throw error;
    }
  }

  if (!response.ok) {
    const message = [payload.detail, payload.error, payload.message]
      .find((value): value is string => typeof value === 'string' && !!value.trim());
    throw new Error(message || `Agent API request failed (${response.status}).`);
  }
  return payload;
};

const refreshSupabaseAuthHeader = async (): Promise<string> => {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Your Supabase session has expired. Please sign in again.');
  }

  try {
    const { data, error } = await client.auth.refreshSession();
    if (error || !data.session?.access_token) {
      throw new Error('Session refresh failed.');
    }
    return `Bearer ${data.session.access_token}`;
  } catch {
    throw new Error('Your Supabase session has expired. Please sign in again.');
  }
};

export async function postAgentApi(path: string, body: AgentApiPayload): Promise<AgentApiPayload> {
  let authHeader = await getClientAuthHeader();
  if (!authHeader) {
    throw new Error('Your Supabase session is missing or expired. Please sign in again.');
  }

  const url = getApiUrl(path);
  const sendRequest = async (authorization: string): Promise<Response> => {
    try {
      return await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authorization
        },
        body: JSON.stringify(body)
      });
    } catch {
      throw new Error('Could not reach the Agent API. Check your connection and try again.');
    }
  };

  let response = await sendRequest(authHeader);
  if (response.status === 401) {
    authHeader = await refreshSupabaseAuthHeader();
    response = await sendRequest(authHeader);
    if (response.status === 401) {
      throw new Error('The Agent API could not verify your session. Please sign in again.');
    }
  }

  return parseResponse(response);
}
