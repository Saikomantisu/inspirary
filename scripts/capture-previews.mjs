import { existsSync } from 'node:fs';
import { link, mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { parseCatalog } from '../src/lib/catalog.ts';

const previewDir = 'src/assets/previews';
const outputDir = process.env.PREVIEW_OUTPUT_DIR || previewDir;
async function missingLocalPreviews() {
  const files = (await readdir('collections', { recursive: true })).filter(file => file.endsWith('.md'));
  const catalog = parseCatalog(Object.fromEntries(await Promise.all(files.map(async file =>
    [join('collections', file), await readFile(join('collections', file), 'utf8')],
  ))));
  return catalog.flatMap(({ id, resources }) => resources
    .map(({ url, slug }) => ({ url, file: join(id, slug + '.webp') }))
    .filter(({ file }) => !existsSync(join(previewDir, file)) && !existsSync(join(outputDir, file))));
}

const planPath = process.env.PREVIEW_PLAN;
const missing = planPath
  ? JSON.parse(await readFile(planPath, 'utf8')).filter(entry => entry.source === 'capture')
    .map(({ url, key }) => ({ url, file: key + '.webp' }))
  : await missingLocalPreviews();

if (!missing.length) {
  console.log('Every resource already has a preview.');
} else {
  const browser = await chromium.launch();
  try {
    for (const { url, file } of missing) {
      const context = await browser.newContext({
        viewport: { width: 1320, height: 873 },
        deviceScaleFactor: 2,
        reducedMotion: 'reduce',
      });
      try {
        const page = await context.newPage();
        const response = await page.goto(url, { waitUntil: 'load', timeout: 45000 });
        if (!response?.ok()) throw new Error('Page returned HTTP ' + (response?.status() ?? 'unknown'));
        await page.waitForFunction(() => document.fonts.status === 'loaded' &&
          Array.from(document.images).every(image => {
            const { top, bottom } = image.getBoundingClientRect();
            return bottom <= 0 || top >= innerHeight || image.complete;
          }), null, { timeout: 8000 }).catch(error => {
          if (error.name !== 'TimeoutError') throw error;
          console.warn('Some assets were still loading on ' + url);
        });
        const png = await page.screenshot({ scale: 'device', animations: 'disabled', timeout: 15000 });
        const webp = await sharp(png).resize({ width: 1920 }).webp({ quality: 85 }).toBuffer();
        const destination = join(outputDir, file);
        await mkdir(dirname(destination), { recursive: true });
        const temporary = destination + '.' + randomUUID() + '.tmp';
        await writeFile(temporary, webp);
        try {
          // Publish the completed image only if another capture hasn't already won.
          await link(temporary, destination);
          console.log('Captured ' + destination);
        } catch (error) {
          if (error.code !== 'EEXIST') throw error;
        } finally {
          await unlink(temporary);
        }
      } catch (error) {
        console.error('Failed to capture (' + error.message + ') ' + url);
        process.exitCode = 1;
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
