import { createHash } from 'node:crypto';
import patches from './demo-refresh-data.json' with { type: 'json' };
import { normalizeText } from './rich-text.js';

export async function refreshProductDemos(db) {
  const marker = db.collection('migrations').doc('stealthgpt-product-demos-dec-2026');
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
      blocks[p.block] = { ...original, text: normalizeText(p.new, 20000) };
      tx.update(refs[i], { blocks, revision: s.revision + 1, updatedAt: new Date().toISOString() });
      result.updated++;
    });
    tx.set(marker, { result, completedAt: new Date().toISOString() });
    return result;
  });
}
