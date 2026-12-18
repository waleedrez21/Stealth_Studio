import { documentFor, encodeDocument, plainText } from './rich-text.js';
import { nextRecord, scriptInput } from './validation.js';

const draftId = 'e2d230c8-10de-44ad-98a2-771024242638';
const reference = 'https://www.tiktok.com/@studywbledi/video/7710242426388024607';
const block = (section, text, extra = {}) => ({ type: 'text', section, text, ...extra });
const draft = scriptInput.parse({
  title: 'Day 1 testing AI humanizers so you don’t have to',
  summary: 'A quick before-and-after AI humanizer test. Use the same essay in both checks and invite viewers to suggest the next tool.',
  status: 'draft',
  folder: 'general',
  subfolder: 'stealthgpt',
  notes: 'Reference: @studywbledi. Aim for approximately 30–35 seconds. Adapt the series format for StealthGPT. Record both detector checks using the same essay and the same detector. Report the actual results; do not promise a specific score or guarantee that any detector can be bypassed.',
  references: [{ label: 'TikTok inspiration — Day 1', url: reference }],
  blocks: [
    block('Note', 'Use StealthGPT for the humanizer demo. Prepare a sample essay about stepping outside your comfort zone before filming. Show the real detector results on camera.'),
    block('On-screen text', 'Day 1 testing AI humanizers so you don’t have to'),
    block('Script', [
      '[Start with a face-to-camera shot. Put the on-screen hook above your head.]',
      'I’m testing AI humanizers so you don’t have to. First up, StealthGPT. Let’s see what it actually does.',
      '[End scene]',
      '[Show ChatGPT on your laptop. Type “Write me a short essay about stepping outside your comfort zone.” Generate a sample essay and scroll to the bottom.]',
      'I made a random essay in ChatGPT. Let’s copy it and check what the detector says.',
      '[Copy the sample into ZeroGPT. Run the check and point to the actual score.]',
      '[End scene]',
      '[Show the StealthGPT homepage with the brand and website address clearly visible. Open the AI Humanizer and paste in the same sample.]',
      'Now I’m going to put that exact same essay into StealthGPT and click Humanize.',
      '[Show the Humanize click, then cut to the generated rewrite. Scroll slowly through the output.]',
      '[End scene]',
      '[Copy the complete rewritten text, return to ZeroGPT and run the same test. Zoom in on the new result.]',
      'Okay, let’s see the difference. This is what the detector says after rewriting.',
      '[React naturally to the actual score. Briefly show the before and after results side by side.]',
      '[Cut back to your face.]',
      'Which AI humanizer should I test next? Let me know in the comments.',
      '[Video ends]',
    ].join('\n\n')),
    block('CTA', ''),
    block('Captions', 'White text with a black outline, 2–4 words per line. Place subtitles below your face and keep detector scores readable. Keep the main hook at the top for the opening shot.'),
    block('Audio', 'NONE', { audio: { mode: 'none', url: '' } }),
    block('Background', 'Film beside a window in a hoodie or casual outfit, with natural lighting. Alternate handheld face shots and close-ups of your laptop, like the reference.'),
    block('Description', 'Testing AI humanizers so you don’t have to. Which one should I try next? #studytok #aitools #aihumanizers #college'),
  ],
});

const nodeText = node => {
  if (node.type === 'text') return node.text || '';
  if (node.type === 'hardBreak') return '\n';
  return (node.content || []).map(nodeText).join('');
};
function isPromo(value) {
  const line = value.trim().replace(/\s+/g, ' ');
  return /^\[Before filming, go to .*stealthgpt\.ai\/pricing.*\$\s*1 promotion/i.test(line) ||
    /^(?:Right now, you can get started for just|For a limited time, you can get started for)\s*\$\s*1(?:\.|\s).*?(?:link in (?:my |the )?bio|stealthgpt\.ai|humanchatgpt\.com)/i.test(line);
}
export function removePromoText(value) {
  if (typeof value !== 'string' || !/\$\s*1\b/.test(value)) return value;
  const doc = documentFor(value);
  const content = doc.content.filter(node => node.type !== 'paragraph' || !isPromo(nodeText(node)));
  if (content.length === doc.content.length) return value;
  if (!content.length || !plainText(encodeDocument({type:'doc', content})).trim()) return '';
  if (!value.startsWith('stealth:rich:v1:')) return content.map(nodeText).join('\n');
  return encodeDocument({ ...doc, content });
}

export async function pausePromotionAndSaveDraft(db) {
  const scripts = db.collection('scripts');
  const marker = db.collection('migrations').doc('stealthgpt-pause-one-dollar-dec-18-2026');
  return db.runTransaction(async tx => {
    const done = await tx.get(marker);
    if (done.exists) return done.data().result;
    const all = await tx.get(scripts);
    const newDraft = scripts.doc(draftId);
    const existingDraft = await tx.get(newDraft);
    const now = new Date().toISOString();
    const counts = { published: 0, draft: 0, archived: 0 };
    for (const snap of all.docs) {
      const data = snap.data();
      if (!Object.hasOwn(counts, data.status)) continue;
      const blocks = (data.blocks || []).map(b => b.type === 'text' ? { ...b, text: removePromoText(b.text) } : b);
      const notes = removePromoText(data.notes);
      const summary = removePromoText(data.summary);
      if (JSON.stringify(blocks) === JSON.stringify(data.blocks || []) && notes === data.notes && summary === data.summary) continue;
      tx.update(snap.ref, { blocks, ...(typeof notes === 'string' ? { notes } : {}), ...(typeof summary === 'string' ? { summary } : {}), revision: (data.revision ?? 0) + 1, updatedAt: now });
      counts[data.status]++;
    }
    if (!existingDraft.exists) {
      tx.set(newDraft, nextRecord(null, draft, { uid: 'coaching-team', name: 'Coaching team' }, now));
    }
    const result = { counts, draftId, draftCreated: !existingDraft.exists };
    tx.set(marker, { result, completedAt: now });
    return result;
  });
}
