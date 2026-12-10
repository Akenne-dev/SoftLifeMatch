import "server-only";
import { env } from "@/server/env";
import { reportError } from "./observability";

/**
 * Films in Nigerian cinemas, from The Movie Database (TMDB, https://developer.themoviedb.org). Needs
 * TMDB_API_KEY (free). TMDB lists films, not each cinema's timetable, so the page links out for showtimes.
 */
export interface Movie {
  id: string;
  title: string;
  overview: string | null;
  posterUrl: string | null;
  releaseDate: string | null;
}

interface TmdbMovie {
  id?: number;
  title?: string;
  overview?: string;
  poster_path?: string | null;
  release_date?: string;
  adult?: boolean;
}

const KEEP_MS = 12 * 3_600_000;
const RETRY_MS = 10 * 60_000;
let cached: { until: number; movies: Movie[] } | null = null;

export function toMovies(results: TmdbMovie[]): Movie[] {
  return results
    .filter((m): m is TmdbMovie & { id: number; title: string } => Boolean(m.id && m.title && !m.adult))
    .slice(0, 18)
    .map((m) => ({
      id: String(m.id),
      title: m.title,
      overview: m.overview?.trim() || null,
      posterUrl: m.poster_path && /^\/[\w.-]+$/.test(m.poster_path) ? `https://image.tmdb.org/t/p/w342${m.poster_path}` : null,
      releaseDate: m.release_date || null,
    }));
}

export async function nowShowing(): Promise<Movie[]> {
  const key = env().TMDB_API_KEY;
  if (!key) return [];
  if (cached && cached.until > Date.now()) return cached.movies;
  try {
    const url = new URL("https://api.themoviedb.org/3/movie/now_playing");
    url.searchParams.set("region", "NG");
    url.searchParams.set("language", "en-US");
    // TMDB gives two kinds of key: the long "read access token" and the short "API key".
    const token = key.startsWith("eyJ");
    if (!token) url.searchParams.set("api_key", key);
    const res = await fetch(url, { headers: { accept: "application/json", ...(token ? { authorization: `Bearer ${key}` } : {}) }, cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`TMDB answered ${res.status}.`);
    const body = (await res.json()) as { results?: TmdbMovie[] };
    cached = { until: Date.now() + KEEP_MS, movies: toMovies(body.results ?? []) };
  } catch (error) {
    reportError(error, { area: "cinema" });
    cached = { until: Date.now() + RETRY_MS, movies: cached?.movies ?? [] };
  }
  return cached.movies;
}
