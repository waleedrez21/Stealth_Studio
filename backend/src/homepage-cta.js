import targets from './homepage-cta-targets.json' with { type: 'json' };
import { documentFor, encodeDocument, normalizeText, plainText } from './rich-text.js';

const cue = '[Before filming, go to StealthGPT’s homepage. Make sure the logo, brand name, and website link are visible]';
const dialogue = 'Click the link in my bio or go to StealthGPT.ai to get started.';
const paragraph = text => ({ type: 'paragraph', content: [{ type: 'text', text }] });

export function addHomepageCta(value) {
  if (plainText(value).includes(dialogue)) return value;
  const doc = documentFor(value);
  const content = doc.content;
  const last = content.findLastIndex(node => node.type !== 'paragraph' || node.content?.length);
  const endCue = last >= 0 && /^\[video ends\]$/i.test(plainText(encodeDocument({ type: 'doc', content: [content[last]] })).trim());
  // Keep an existing end cue after the new spoken closing line.
  content.splice(endCue ? last : last + 1, 0, paragraph(cue), paragraph(dialogue));
  return normalizeText(encodeDocument(doc), 20000);
}

export async function publishHomepageCta(db) {
  const marker = db.collection('migrations').doc('stealthgpt-homepage-cta-dec-20-2026');
  const scripts = db.collection('scripts');
  return db.runTransaction(async tx => {
    const done = await tx.get(marker);
    if (done.exists) return done.data().result;
    const refs = targets.map(id => scripts.doc(id));
    const snaps = await tx.getAll(...refs);
    const result = { updated: 0, alreadyPresent: 0, skipped: [] };
    for (let i = 0; i < refs.length; i++) {
      const script = snaps[i].data();
      const index = script?.blocks?.findIndex(b => b.type === 'text' && b.section === 'Script') ?? -1;
      if (!['published', 'draft', 'archived'].includes(script?.status) || index < 0 || typeof script.blocks[index].text !== 'string') {
        result.skipped.push(targets[i]);
        continue;
      }
      const blocks = [...script.blocks];
      const text = addHomepageCta(blocks[index].text);
      if (text === blocks[index].text) {
        result.alreadyPresent++;
        continue;
      }
      blocks[index] = { ...blocks[index], text };
      tx.update(refs[i], { blocks, revision: (script.revision ?? 0) + 1, updatedAt: new Date().toISOString() });
      result.updated++;
    }
    tx.set(marker, { result, completedAt: new Date().toISOString() });
    return result;
  });
}
