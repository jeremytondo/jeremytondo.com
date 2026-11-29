import { execFileSync } from 'node:child_process';

const git = (args: string[]) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

/**
 * When any of `files` last changed in a commit, as YYYY-MM-DD, for the
 * sitemap's <lastmod>. Null when it can't be known truthfully: no git, the
 * files were never committed, or a shallow clone (where every file would look
 * as new as the latest commit). CI checks out full history for this.
 */
export function lastModified(files: string[]): string | null {
  try {
    if (git(['rev-parse', '--is-shallow-repository']) !== 'false') return null;
    const date = git(['log', '-1', '--format=%cs', '--', ...files]);
    return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  } catch {
    return null;
  }
}
