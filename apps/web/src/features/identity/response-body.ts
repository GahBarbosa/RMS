/** Nest may return an empty 200 body when a nullable controller returns null. */
export async function readApiResponse<T>(response: Response): Promise<T> {
  if (response.status === 204 || response.status === 205) return undefined as T;
  const text = await response.text();
  return (text.trim() === "" ? null : JSON.parse(text)) as T;
}
