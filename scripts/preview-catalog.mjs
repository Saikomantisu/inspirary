import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseCollections } from '../src/lib/catalog.ts';

const git = (...args) => execFileSync('git', args, { maxBuffer: 16 * 1024 * 1024 });
const paths = (...args) => git(...args).toString().split('\0').filter(Boolean);
const assets = 'src/assets/previews/';
const store = 'refs/remotes/origin/website-previews';

function entries(ref) {
  const files = paths('ls-tree', '-rz', '--name-only', ref, 'collections/')
    .filter(file => /^collections\/[^/]+\/[^/]+\.md$/.test(file));
  const sources = Object.fromEntries(files.map(file => [file, git('show', ref + ':' + file).toString()]));
  return parseCollections(sources).flatMap(({ id, resources }) => resources.map(({ slug, url, name }) => {
    const file = id + '/' + slug + '.webp';
    const key = createHash('sha256').update(JSON.stringify([file, url])).digest('hex');
    return { file, url, name, key };
  }));
}

const [mode, output] = process.argv.slice(2);
const hasStore = git('ls-remote', '--heads', 'origin', 'refs/heads/website-previews').length > 0;
if (hasStore) git('fetch', '--depth=1', 'origin', '+refs/heads/website-previews:' + store);
const stored = new Set(hasStore ? paths('ls-tree', '-z', '--name-only', store, 'generated/') : []);

if (mode === 'restore') {
  for (const { file, key } of entries('HEAD')) {
    const path = assets + file;
    const blob = 'generated/' + key + '.webp';
    if (!existsSync(path) && stored.has(blob)) {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, git('show', store + ':' + blob));
    }
  }
} else if (mode === 'plan') {
  const { pull_request: pr } = JSON.parse(readFileSync(
    // Actions resets GITHUB_EVENT_PATH for each step, so a workflow_run job passes its pull request here.
    process.env.PREVIEW_EVENT_PATH || process.env.GITHUB_EVENT_PATH, 'utf8'));
  const head = pr.head.sha;
  // Read Git blobs as data. Only the base revision supplies executable code.
  git('fetch', '--depth=1', 'origin', head);
  const previous = new Set(entries(pr.base.sha).map(entry => entry.key));
  const checkedIn = new Set(paths('ls-tree', '-rz', '--name-only', head, assets));
  const plan = entries(head).filter(entry => !previous.has(entry.key)).map(entry => ({
    ...entry,
    source: checkedIn.has(assets + entry.file) ? 'pr'
      : stored.has('generated/' + entry.key + '.webp') ? 'stored' : 'capture',
  }));
  mkdirSync(output, { recursive: true });
  writeFileSync(join(output, 'plan.json'), JSON.stringify(plan));
  console.log('Resources to review: ' + plan.length);
} else {
  throw Error('Expected plan or restore');
}
