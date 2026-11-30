import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const offlineHtmlPath = path.join(rootDir, 'dist-offline', 'index.html');
const specsDir = path.join(rootDir, 'public', 'specs');
const outDir = path.join(rootDir, 'release');
const outFile = path.join(outDir, 'AUTOSAR_Classic_Workbench_Offline.html');

if (!fs.existsSync(offlineHtmlPath)) {
  console.error('Missing dist-offline/index.html. Run vite build --config vite.offline.config.ts first.');
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(path.join(specsDir, 'manifest.json'), 'utf8'));
const docs = {};

for (const entry of manifest) {
  const docPath = path.join(specsDir, `${entry.id}.json`);
  if (fs.existsSync(docPath)) {
    docs[entry.id] = JSON.parse(fs.readFileSync(docPath, 'utf8'));
  }
}

const safeJson = JSON.stringify({ manifest, docs }).replace(/<\//g, '<\\/');
const injectScript = `<script>window.__EMBEDDED_SPECS__=${safeJson};</script>`;

let html = fs.readFileSync(offlineHtmlPath, 'utf8');

// Remove external Google Fonts links so offline/airgapped opening never stalls on DNS/proxy
html = html.replace(/<link[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>\s*/gi, '');
// Remove type="module" crossorigin attribute if present on inline bundle script
html = html.replace(/<script\s+type="module"\s+crossorigin>/gi, '<script type="module">');

// Inject embedded specs right before the first <script tag (so it is ready before React mounts)
const scriptIdx = html.indexOf('<script');
if (scriptIdx === -1) {
  html = html.replace('</body>', `${injectScript}\n</body>`);
} else {
  html = html.slice(0, scriptIdx) + injectScript + '\n' + html.slice(scriptIdx);
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outFile, html, 'utf8');

const sizeMb = (Buffer.byteLength(html, 'utf8') / (1024 * 1024)).toFixed(2);
console.log(`Built single-file offline workbench: ${outFile} (${sizeMb} MB, ${Object.keys(docs).length} embedded specs)`);
