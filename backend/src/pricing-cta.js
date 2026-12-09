import { createHash } from 'node:crypto';
import targets from './pricing-cta-targets.json' with { type: 'json' };
import { documentFor, encodeDocument, normalizeText, plainText } from './rich-text.js';

const pricingUrl = 'https://www.stealthgpt.ai/pricing';
const text = (value) => ({ type: 'text', text: value });
const paragraph = (...content) => ({ type: 'paragraph', content });
const cta = normalizeText('stealth:rich:v1:' + JSON.stringify({
  type: 'doc',
  content: [
    paragraph(
      text('[Before filming, go to '),
      { ...text(pricingUrl), marks: [{ type: 'link', attrs: { href: pricingUrl } }] },
      text('. Point at the screen with your finger showing the $1 promotion]'),
    ),
    paragraph(text('For a limited time, you can get started for $1. Click the link in my bio or go to Stealthgpt.ai')),
    paragraph(text('[Video ends]')),
  ],
}), 20000);

export function publishPricingCta(db) {
  const marker = db.collection('migrations').doc('stealthgpt-one-dollar-cta-dec-2026');
  const scripts = db.collection('scripts');
  return db.runTransaction(async tx => {
    const applied = await tx.get(marker);
    if (applied.exists) return applied.data().result;
    const refs = targets.map(({ id }) => scripts.doc(id));
    const docs = await tx.getAll(...refs);
    const result = { updated: 0, skipped: [] };
    for (const [i, { id, beforeHash }] of targets.entries()) {
      const script = docs[i].data();
      const block = script?.blocks?.findIndex(b => b.type === 'text' && b.section === 'CTA');
      const original = script?.blocks?.[block];
      if (script?.status !== 'published' || !(script.folder === 'general' ||
          script.additionalFolders?.some(f => f.folder === 'general')) ||
          typeof original?.text !== 'string' ||
          createHash('sha256').update(original.text).digest('hex') !== beforeHash) {
        result.skipped.push(id);
        continue;
      }
      const blocks = [...script.blocks];
      blocks[block] = { ...original, text: cta };
      tx.update(refs[i], { blocks, revision: (script.revision ?? 0) + 1, updatedAt: new Date().toISOString() });
      result.updated++;
    }
    tx.set(marker, { result, completedAt: new Date().toISOString() });
    return result;
  });
}

export function movePricingCtaIntoScripts(db) {
  const marker = db.collection('migrations').doc('stealthgpt-inline-pricing-cta-dec-2026');
  const scripts = db.collection('scripts');
  return db.runTransaction(async tx => {
    const applied = await tx.get(marker);
    if (applied.exists) return applied.data().result;
    const refs = targets.map(({ id }) => scripts.doc(id));
    const docs = await tx.getAll(...refs);
    const result = { updated: 0, skipped: [] };
    for (const [i, { id }] of targets.entries()) {
      const script = docs[i].data();
      if (script?.status !== 'published' || !(script.folder === 'general' ||
          script.additionalFolders?.some(f => f.folder === 'general'))) {
        result.skipped.push(id);
        continue;
      }
      const findSection = section => script.blocks.findIndex(b => b.type === 'text' && b.section === section);
      const scriptIndex = findSection('Script');
      const ctaIndex = findSection('CTA');
      if (scriptIndex < 0 || script.blocks[ctaIndex]?.text !== cta) {
        result.skipped.push(id);
        continue;
      }
      const blocks = [...script.blocks];
      const doc = documentFor(blocks[scriptIndex].text);
      const tail = doc.content.findLastIndex(node => node.type !== 'paragraph' || node.content?.length);
      const last = doc.content[tail];
      // Keep the hold on the result, but let the pricing shot end the video.
      if (last?.type === 'paragraph' &&
          plainText(encodeDocument({ type: 'doc', content: [last] })) ===
            '[Hold on this result for two beats. End the video here.]') {
        doc.content[tail] = paragraph(text('[Hold on this result for two beats.]'));
      }
      doc.content.push(...documentFor(cta).content);
      blocks[scriptIndex] = { ...blocks[scriptIndex], text: normalizeText(encodeDocument(doc), 20000) };
      blocks[ctaIndex] = { ...blocks[ctaIndex], text: '' };
      tx.update(refs[i], { blocks, revision: (script.revision ?? 0) + 1, updatedAt: new Date().toISOString() });
      result.updated++;
    }
    tx.set(marker, { result, completedAt: new Date().toISOString() });
    return result;
  });
}
