import { randomUUID, createHash } from 'node:crypto';
import { nextRecord, assertRevision, imageIds } from './validation.js';
import { normalizeFolderDescription, studySimDescription, studySimIntro, simulationsDescription } from './folder-guidance.js';

export function firestoreStore(db, bucket) {
  const scripts = db.collection('scripts');
  const assets = db.collection('assets');
  const ideas = db.collection('ideas');
  const folderDescriptions = db.collection('folderDescriptions');
  async function updateScriptImageVisibility(tx, script, scriptId, isPublic) {
    const refs = imageIds(script).map((id) => assets.doc(id));
    const images = refs.length ? await tx.getAll(...refs) : [];
    images.forEach((image, i) => {
      if (!image.exists) {
        if (isPublic)
          throw Object.assign(new Error('An image is unavailable. No changes were saved.'), { status: 409 });
        return;
      }
      const published = new Set(image.data().publishedScriptIds || []);
      published.delete(scriptId);
      if (isPublic) published.add(scriptId);
      tx.update(refs[i], { publishedScriptIds: [...published] });
    });
  }
  return {
    async getFolderDescription(folder = 'study-sim') {
      const snap = await folderDescriptions.doc(folder).get();
      const value = snap.exists ? snap.data() : null;
      let description = value?.description ?? (folder === 'study-sim' ? studySimDescription : folder === 'simulations' ? simulationsDescription : '');
      if (folder === 'study-sim' && !value?.includesStudySimIntro) {
        description = [studySimIntro, description].filter(Boolean).join('\n\n');
      }
      return { description: normalizeFolderDescription(folder, description), revision: value?.revision ?? 0 };
    },
    async saveFolderDescription(input, user, folder = 'study-sim') {
      return db.runTransaction(async (tx) => {
        const ref = folderDescriptions.doc(folder);
        const snap = await tx.get(ref);
        const old = snap.exists ? snap.data() : null;
        if ((old?.revision ?? 0) !== input.revision)
          throw Object.assign(new Error('Another coach updated this description. Reload it before saving.'), { status: 409 });
        const record = {
          description: normalizeFolderDescription(folder, input.description),
          revision: (old?.revision ?? 0) + 1,
          updatedAt: new Date().toISOString(),
          updatedBy: user.uid,
          ...(folder === 'study-sim' ? { includesStudySimIntro: true } : {}),
        };
        tx.set(ref, record);
        return { description: record.description, revision: record.revision };
      });
    },
    async listIdeas() {
      const snap = await ideas.where('status', '==', 'active').get();
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async saveIdea(id, input, user) {
      const ref = ideas.doc(id || randomUUID());
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const old = snap.exists ? snap.data() : null;
        if (id) assertRevision(old, input.revision);
        const now = new Date().toISOString();
        const record = {
          title: input.title,
          url: input.url,
          thoughts: input.thoughts,
          status: 'active',
          revision: old ? old.revision + 1 : 0,
          author: old?.author || user.name || user.email,
          createdAt: old?.createdAt || now,
          updatedAt: now,
          updatedBy: user.name || user.email,
        };
        tx.set(ref, record);
        return { id: ref.id, ...record };
      });
    },
    async removeIdea(id, revision, user) {
      return db.runTransaction(async (tx) => {
        const ref = ideas.doc(id);
        const snap = await tx.get(ref);
        const old = snap.exists ? snap.data() : null;
        assertRevision(old, revision);
        tx.update(ref, {
          status: 'deleted',
          revision: old.revision + 1,
          updatedAt: new Date().toISOString(),
          updatedBy: user.name || user.email,
        });
      });
    },
    async list(status) {
      const snap = await scripts.where('status', '==', status).get();
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort(
          (a, b) =>
            (status === 'published' ? Number(b.urgent === true) - Number(a.urgent === true) : 0) ||
            (status !== 'published' ? b.updatedAt : b.createdAt).localeCompare(
              status !== 'published' ? a.updatedAt : a.createdAt,
            ),
        );
    },
    async get(id) {
      const s = await scripts.doc(id).get();
      return s.exists ? { id: s.id, ...s.data() } : null;
    },
    async save(id, input, user) {
      const ref = scripts.doc(id || input.creationId || randomUUID());
      const fingerprint = createHash('sha256').update(JSON.stringify(input)).digest('hex');
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const old = snap.exists ? snap.data() : null;
        // A dropped response can be retried without creating another draft or applying a save twice.
        if (input.requestId && old?.lastSave?.requestId === input.requestId &&
            old.lastSave.authorId === user.uid && old.lastSave.fingerprint === fingerprint &&
            old.lastSave.revision === old.revision)
          return { id: ref.id, ...old };
        if (!id && old)
          throw Object.assign(new Error('This draft already exists or has changed. Open it before saving again.'), { status: 409 });
        if (old?.status === 'archived')
          throw Object.assign(new Error('Restore this script before editing it.'), { status: 409 });
        if (id && !old)
          throw Object.assign(new Error('This script is unavailable.'), { status: 409 });
        const record = nextRecord(old, input, user, new Date().toISOString());
        if (input.requestId) record.lastSave = {
          requestId: input.requestId, authorId: user.uid, fingerprint, revision: record.revision,
        };
        // Update image visibility in the same transaction as the script.
        // Include previous images so removed images lose this published reference.
        const ids = [...new Set([...imageIds(old), ...imageIds(record)])];
        const assetRefs = ids.map((x) => assets.doc(x));
        const assetSnaps = assetRefs.length ? await tx.getAll(...assetRefs) : [];
        for (let i = 0; i < ids.length; i++) {
          if (!assetSnaps[i].exists)
            throw Object.assign(new Error('An image is unavailable. Upload it again.'), {
              status: 400,
            });
          const refs = new Set(assetSnaps[i].data().publishedScriptIds || []);
          refs.delete(ref.id);
          if (record.status === 'published' && imageIds(record).includes(ids[i])) refs.add(ref.id);
          tx.update(assetRefs[i], { publishedScriptIds: [...refs] });
        }
        tx.set(ref, record);
        return { id: ref.id, ...record };
      });
    },
    async setPinned(id, urgent, revision, user) {
      return db.runTransaction(async (tx) => {
        const ref = scripts.doc(id);
        const snap = await tx.get(ref);
        const old = snap.exists ? snap.data() : null;
        assertRevision(old, revision);
        if (old.status !== 'published')
          throw Object.assign(new Error('Only published scripts can be pinned. Reload the library.'), { status: 409 });
        const record = {
          ...old, urgent, revision: old.revision + 1,
          updatedAt: new Date().toISOString(), updatedBy: user.name || user.email,
        };
        tx.set(ref, record);
        return { id, ...record };
      });
    },
    async moveToDraft(id, revision, user) {
      return db.runTransaction(async (tx) => {
        const ref = scripts.doc(id);
        const snap = await tx.get(ref);
        const old = snap.exists ? snap.data() : null;
        assertRevision(old, revision);
        if (old.status !== 'published')
          throw Object.assign(new Error('Only published scripts can be moved to drafts.'), { status: 409 });
        await updateScriptImageVisibility(tx, old, id, false);
        const changes = {
          status: 'draft',
          revision: old.revision + 1,
          updatedAt: new Date().toISOString(),
          updatedBy: user.name || user.email,
        };
        tx.update(ref, changes);
        return { id, ...old, ...changes };
      });
    },
    async setArchived(id, archived, revision, user) {
      return db.runTransaction(async (tx) => {
        const ref = scripts.doc(id);
        const snap = await tx.get(ref);
        const old = snap.exists ? snap.data() : null;
        assertRevision(old, revision);
        if (archived === (old.status === 'archived'))
          throw Object.assign(new Error('This script has changed. Reload it and try again.'), { status: 409 });
        const status = archived ? 'archived' : old.archivePreviousStatus === 'draft' ? 'draft' : 'published';
        await updateScriptImageVisibility(tx, old, id, status === 'published');
        const now = new Date().toISOString();
        const record = {
          ...old, status, revision: old.revision + 1, updatedAt: now,
          updatedBy: user.name || user.email,
          archivePreviousStatus: archived ? old.status : old.archivePreviousStatus || 'published',
          archivedAt: archived ? now : null,
        };
        tx.set(ref, record);
        return { id, ...record };
      });
    },
    async remove(id, revision, user) {
      const ref = scripts.doc(id);
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const old = snap.exists ? snap.data() : null;
        assertRevision(old, revision);
        const refs = imageIds(old).map((x) => assets.doc(x));
        const snapshots = refs.length ? await tx.getAll(...refs) : [];
        snapshots.forEach((s, i) => {
          if (s.exists)
            tx.update(refs[i], {
              publishedScriptIds: (s.data().publishedScriptIds || []).filter((x) => x !== id),
            });
        });
        tx.update(ref, {
          status: 'deleted',
          revision: old.revision + 1,
          updatedAt: new Date().toISOString(),
          updatedBy: user.name || user.email,
        });
      });
    },
    async upload(buffer, mime, user) {
      const id = randomUUID();
      const file = bucket.file(`images/${id}`);
      await file.save(buffer, {
        resumable: false,
        metadata: { contentType: mime, cacheControl: 'private, no-store' },
      });
      try {
        await assets.doc(id).create({
          ownerId: user.uid,
          mime,
          size: buffer.length,
          createdAt: new Date().toISOString(),
          publishedScriptIds: [],
        });
      } catch (e) {
        await file.delete().catch(() => {});
        throw e;
      }
      return { id };
    },
    async image(id) {
      const meta = await assets.doc(id).get();
      if (!meta.exists) return null;
      return { ...meta.data(), stream: () => bucket.file(`images/${id}`).createReadStream() };
    },
    subscribe(status, onChange, onError) {
      return scripts.where('status', '==', status).onSnapshot(() => onChange(), onError);
    },
    async health() {
      await scripts.limit(1).get();
    },
  };
}
