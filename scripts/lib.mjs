import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPOS_PATH = path.join(root, 'public/data/repos.json');
export const TAXONOMY_PATH = path.join(root, 'public/data/taxonomy.json');

export async function readJson(p) { return JSON.parse(await readFile(p, 'utf8')); }
export async function writeJson(p, obj) { await writeFile(p, JSON.stringify(obj, null, 2) + '\n'); }
export const today = () => new Date().toISOString().slice(0, 10);

// id = owner__name, лише символи, дозволені в параметрі startapp Telegram.
export const makeId = (fullName) => fullName.replace('/', '__').replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 64);

export async function gh(pathname) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'repo-catalog-miniapp' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com${pathname}`, { headers });
  if (!res.ok) {
    const err = new Error(`GitHub API ${res.status} for ${pathname}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// GraphQL потрібен лише для власної обкладинки репо (social preview). Без токена пропускаємо.
export async function ghGraphql(query, variables) {
  if (!process.env.GITHUB_TOKEN) return null;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'repo-catalog-miniapp',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.data ?? null;
}
