export const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api'

const TOKEN_KEY = 'patitas_token'
export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (token: string | null) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY)

/** Cliente mínimo para la API REST. Lanza Error con el mensaje del servidor. */
export async function api<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
  let data: unknown
  try {
    data = await res.json()
  } catch {
    throw new Error('La API devolvió una respuesta no válida')
  }
  if (!res.ok) throw new Error((data as { message?: string }).message ?? `Error ${res.status}`)
  return data as T
}
