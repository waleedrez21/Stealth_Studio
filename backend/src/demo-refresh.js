import { createHash } from 'node:crypto';
import patches from './demo-refresh-data.json' with { type: 'json' };
import gtaFinalsDemo from './gta-finals-demo.json' with { type: 'json' };
import directEssayDemo from './direct-essay-demo.json' with { type: 'json' };
import dashboardDemo from './dashboard-demo.json' with { type: 'json' };
import campusDemo from './campus-demo.json' with { type: 'json' };
import cues from './creator-cues.json' with { type: 'json' };
import scenes from './reference-scenes.json' with { type: 'json' };
import { normalizeText } from './rich-text.js';

export async function refreshProductDemos(db) {
  return applyScenes(db, 'stealthgpt-product-demos-dec-2026', patches, p => p.new);
}

export function refreshReferenceScenes(db) {
  return applyScenes(db, 'stealthgpt-reference-scenes-dec-2026', scenes, replaceLines);
}

export function refreshCreatorCues(db) {
  return applyScenes(db, 'stealthgpt-creator-cues-dec-2026', cues, replaceLines);
}

export function refreshCampusDemo(db) {
  return applyScenes(db, 'stealthgpt-campus-demo-dec-2026', campusDemo, replaceLines);
}

export function refreshDashboardDemo(db) {
  return applyScenes(db, 'stealthgpt-dashboard-demo-dec-2026', dashboardDemo, replaceLines);
}

export function refreshDirectEssayDemo(db) {
  return applyScenes(db, 'stealthgpt-direct-essay-demo-dec-2026', directEssayDemo, replaceLines);
}

export function refreshGtaFinalsDemo(db) {
  return applyScenes(db, 'stealthgpt-gta-finals-demo-dec-2026', gtaFinalsDemo, replaceLines);
}

function replaceLines(p, text) {
    const prefix = 'stealth:rich:v1:';
    const doc = JSON.parse(text.slice(prefix.length));
    doc.content.splice(p.start, p.count, ...p.lines.map(text => ({ type: 'paragraph', content: [{ type: 'text', text }] })));
    return prefix + JSON.stringify(doc);
}

function applyScenes(db, key, patches, replacement) {
  const marker = db.collection('migrations').doc(key);
  const scripts = db.collection('scripts');
  return db.runTransaction(async tx => {
    const applied = await tx.get(marker);
    if (applied.exists) return applied.data().result;
    const refs = patches.map(p => scripts.doc(p.id));
    const docs = await tx.getAll(...refs);
    const result = { updated: 0, skipped: [] };
    patches.forEach((p, i) => {
      const s = docs[i].data();
      const original = s?.blocks?.[p.block];
      if (s?.status !== 'published' || s.folder !== 'general' ||
          s.subfolder === 'affiliate-scripts' || s.additionalFolders?.some(f => f.folder === 'first-10') ||
          s.title !== p.title || s.revision !== p.revision || original?.section !== 'Script' ||
          typeof original.text !== 'string' ||
          createHash('sha256').update(original.text).digest('hex') !== p.beforeHash) {
        result.skipped.push(p.id);
        return;
      }
      const blocks = [...s.blocks];
      blocks[p.block] = { ...original, text: normalizeText(replacement(p, original.text), 20000) };
      tx.update(refs[i], { blocks, revision: s.revision + 1, updatedAt: new Date().toISOString() });
      result.updated++;
    });
    tx.set(marker, { result, completedAt: new Date().toISOString() });
    return result;
  });
}
