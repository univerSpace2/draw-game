import { readFile, writeFile } from 'node:fs/promises';
import { publishedPage, sitemap } from './site.js';

// Keep the preview portable: no server, import map, or CDN needed to open it.
async function soundBank(files) {
  const entries = await Promise.all(files.map(async file => [
    file.split('.')[0], await readFile(`src/sounds/${file}`, 'base64'),
  ]));
  return Object.fromEntries(entries);
}
const sounds = {
  effects: await soundBank(['crown.wav', 'bump.wav', 'trip.wav', 'peep.wav', 'start.wav',
    'finish.wav', 'gasp.wav', 'cheer.mp3', 'leap.wav']),
  music: await soundBank(['parade.mp3', 'chase.mp3']),
};
const build = await Bun.build({
  entrypoints: ['src/main.js'],
  define: { __SOUND_BANK__: JSON.stringify(sounds) },
  target: 'browser',
  format: 'iife',
  minify: true,
});
if (!build.success) throw new AggregateError(build.logs, 'Preview build failed');
const [page, license, bundle, still, demo] = await Promise.all([
  readFile('src/preview.html', 'utf8'),
  readFile('node_modules/three/LICENSE', 'utf8'),
  build.outputs[0].text(),
  readFile('preview.png', 'base64'),
  readFile('preview.mp4', 'base64'),
]);
// All three entry points use the same compiled game.
const code = `/*!\n${license}*/\n${bundle}`;
await writeFile('src/preview.bundle.js', code);
const game = page.replace('<script src="preview.bundle.js"></script>', () =>
  `<script>${code.replaceAll(/<\/script/gi, '<\\/script')}</script>`);
const config = JSON.parse(await readFile('site.config.json', 'utf8'));
await writeFile('index.html', publishedPage(game, config));
await writeFile('sitemap.xml', sitemap);
await writeFile('preview.html', game
  .replace('../preview.png', `data:image/png;base64,${still}`)
  .replace('../preview.mp4', `data:video/mp4;base64,${demo}`));
