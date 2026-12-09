// Runs on a separate runner with trusted base-branch code and no browser.
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');

module.exports = async ({ github, context, directory = process.env.PREVIEW_OUTPUT_DIR }) => {
  const repo = context.repo;
  const pr = context.payload.pull_request;
  const plan = JSON.parse(await readFile(join(directory, 'plan.json'), 'utf8'));
  const branch = 'website-previews';
  const marker = '<!-- inspirary-website-previews -->';
  const current = async () => {
    const { data } = await github.rest.pulls.get({ ...repo, pull_number: pr.number });
    return data.state === 'open' && data.head.sha === pr.head.sha;
  };
  if (!(await current())) return;

  async function ensureStore() {
    try {
      await github.rest.git.getRef({ ...repo, ref: 'heads/' + branch });
    } catch (error) {
      if (error.status !== 404) throw error;
      try {
        await github.rest.git.createRef({ ...repo, ref: 'refs/heads/' + branch, sha: pr.base.sha });
      } catch (creationError) {
        if (creationError.status !== 422) throw creationError;
        await github.rest.git.getRef({ ...repo, ref: 'heads/' + branch });
      }
    }
  }

  async function saveOnce(path, bytes) {
    for (let attempt = 1; ; attempt++) {
      try {
        await github.rest.repos.createOrUpdateFileContents({
          ...repo, branch, path, content: bytes.toString('base64'),
          message: 'Save website preview for PR #' + pr.number,
        });
        return;
      } catch (error) {
        if (![409, 422].includes(error.status)) throw error;
        try {
          await github.rest.repos.getContent({ ...repo, ref: branch, path });
          return; // An overlapping run already saved this resource.
        } catch (lookupError) {
          if (lookupError.status !== 404) throw lookupError;
        }
        if (attempt === 5) throw error;
        await new Promise(resolve => setTimeout(resolve, 250 * attempt));
      }
    }
  }

  if (plan.some(entry => entry.source === 'capture')) await ensureStore();
  const images = [];
  for (const { name, file, key, source } of plan) {
    if (!/^[a-f0-9]{64}$/.test(key)) throw Error('Invalid preview key');
    const title = name.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'Website';
    let repository = repo.owner + '/' + repo.repo;
    let ref = branch;
    let path = 'generated/' + key + '.webp';
    if (source === 'pr') {
      repository = pr.head.repo.full_name;
      ref = pr.head.sha;
      path = 'src/assets/previews/' + file;
    } else if (source === 'capture') {
      let bytes;
      try {
        bytes = await readFile(join(directory, key + '.webp'));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        images.push('**' + title + '** — capture failed. See the capture job for details.');
        continue;
      }
      if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') {
        throw Error('Invalid WebP in capture output');
      }
      await saveOnce(path, bytes);
    } else if (source !== 'stored') {
      throw Error('Unknown preview source');
    }
    const url = 'https://raw.githubusercontent.com/' + repository + '/' + ref + '/' +
      path.split('/').map(encodeURIComponent).join('/');
    images.push('**' + title + '**\n\n![' + title + ' screenshot](' + url + ')');
  }

  if (!(await current())) return;
  const issue = { ...repo, issue_number: pr.number };
  const comments = await github.paginate(github.rest.issues.listComments, { ...issue, per_page: 100 });
  const existing = comments.find(c => c.user?.login === 'github-actions[bot]' && c.body?.startsWith(marker));
  if (!existing && !images.length) return;
  const body = [marker, '### Website previews', ...(images.length ? images : ['This PR has no new website previews.'])].join('\n\n');
  if (existing) {
    if (existing.body !== body) await github.rest.issues.updateComment({ ...repo, comment_id: existing.id, body });
  } else {
    await github.rest.issues.createComment({ ...issue, body });
  }
};
