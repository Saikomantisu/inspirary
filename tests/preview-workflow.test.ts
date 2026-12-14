import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import commentPreviews from '../scripts/comment-previews.cjs';

test('a PR shows the reviewed file, and the merged catalog restores exactly those bytes', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'inspirary-review-'));
  const git = (...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const put = (path: string, value: string | Buffer) => writeFileSync(join(cwd, path), value);
  const entry = (name: string, added = '2026-12-14') => put('collections/sites/' + name.toLowerCase() + '.md',
    '---\nname: ' + name + '\nurl: https://example.org/' + name + '\nadded: ' + added + '\ntags: design\n---\n\nDescription.\n');
  const run = (mode: string) => execFileSync(process.execPath, [
    '--import', createRequire(import.meta.url).resolve('tsx/esm'), resolve('scripts/preview-catalog.mjs'), mode, 'review',
  ], { cwd, env: { ...process.env, GITHUB_EVENT_PATH: join(cwd, 'event.json') } });

  git('init', '-b', 'master');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.org');
  git('remote', 'add', 'origin', cwd);
  mkdirSync(join(cwd, 'collections/sites'), { recursive: true });
  put('collections/sites/README.md', '# Sites\n');
  entry('Existing', '2026-12-01');
  git('add', 'collections');
  git('commit', '-m', 'Base catalog');
  const base = git('rev-parse', 'HEAD');
  git('switch', '-c', 'contribution');
  // A contribution adds one file per site, without touching shared files.
  entry('New');
  entry('Manual', '2026-12-13');
  mkdirSync(join(cwd, 'src/assets/previews/sites'), { recursive: true });
  put('src/assets/previews/sites/manual.webp', 'manual image');
  git('add', 'collections', 'src');
  git('commit', '-m', 'Add resources');
  const pr = { number: 12, base: { sha: base }, head: { sha: git('rev-parse', 'HEAD'), repo: { full_name: 'contributor/fork' } } };
  put('event.json', JSON.stringify({ pull_request: pr }));
  run('plan');
  const plan = JSON.parse(readFileSync(join(cwd, 'review/plan.json'), 'utf8'));
  assert.deepEqual(plan.map(({ source }: { source: string }) => source), ['capture', 'pr']);
  const screenshot = readFileSync(resolve('src/assets/previews/assets/fontjoy.webp'));
  put('review/' + plan[0].key + '.webp', screenshot);

  // Simulate another run winning the create race. Its saved image must be used by both the comment and Pages.
  git('switch', '-c', 'website-previews', base);
  mkdirSync(join(cwd, 'generated'));
  const storedPath = 'generated/' + plan[0].key + '.webp';
  const winner = readFileSync(resolve('src/assets/previews/assets/fontshare.webp'));
  put(storedPath, winner);
  git('add', 'generated');
  git('commit', '-m', 'Save concurrent capture');
  git('switch', 'contribution');
  let body = '';
  let creates = 0;
  const context = { repo: { owner: 'owner', repo: 'repo' }, payload: { pull_request: pr } };
  const github = {
    rest: {
      pulls: { get: async () => ({ data: { state: 'open', head: pr.head } }) },
      git: { getRef: async () => ({ data: {} }) },
      repos: {
        createOrUpdateFileContents: async () => { throw Object.assign(Error('Already exists'), { status: 422 }); },
        getContent: async ({ path }: { path: string }) => { assert.equal(path, storedPath); },
      },
      issues: {
        listComments: () => {},
        createComment: async (comment: { body: string }) => { body = comment.body; creates++; },
        updateComment: async (comment: { body: string }) => { body = comment.body; },
      },
    },
    paginate: async () => body ? [{ user: { login: 'github-actions[bot]' }, body, id: 1 }] : [],
  };
  const directory = join(cwd, 'review');
  await commentPreviews({ github, context, directory });
  assert.ok(body.includes('![') && body.includes('/website-previews/' + storedPath));
  assert.ok(body.includes('/contributor/fork/' + pr.head.sha + '/src/assets/previews/sites/manual.webp'));
  run('restore');
  assert.deepEqual(readFileSync(join(cwd, 'src/assets/previews/sites/new.webp')), winner);
  assert.equal(readFileSync(join(cwd, 'src/assets/previews/sites/manual.webp'), 'utf8'), 'manual image');
  run('plan');
  assert.equal(JSON.parse(readFileSync(join(directory, 'plan.json'), 'utf8'))[0].source, 'stored');
  put('review/plan.json', '[]');
  await commentPreviews({ github, context, directory });
  assert.equal(creates, 1);
  assert.match(body, /no new website previews/);
});
