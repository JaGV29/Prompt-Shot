export type PlaceholderType = { id: string; name: string };
export type PromptFragment = { id: string; typeId: string; name: string; content: string; characterName: string | null };

export type Scene = { id: string; name: string; prompt: string };

export async function request<T>(url: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { ...options, headers: { 'Content-Type': 'application/json', ...options?.headers } });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new Error('No se pudo conectar con la API. Comprueba la conexión e inténtalo de nuevo.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
    throw new Error(message || 'No se pudo completar la operación. Inténtalo de nuevo.');
  }
  return response.status === 204 ? undefined as T : response.json();
}
