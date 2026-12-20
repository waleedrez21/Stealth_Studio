import 'dotenv/config';
import { publishHomepageCta } from './homepage-cta.js';
import { pausePromotionAndSaveDraft } from './pause-promotion.js';
import { movePricingCtaIntoScripts, publishPricingCta } from './pricing-cta.js';
import { firebaseServices } from './firebase.js';
import { firestoreStore } from './store.js';
import { createApp } from './app.js';
import { labelExistingStudySimScripts } from './studysim-migration.js';
import { refreshGtaFinalsDemo, refreshDirectEssayDemo, refreshDashboardDemo, refreshCampusDemo, refreshCreatorCues, refreshProductDemos, refreshReferenceScenes } from './demo-refresh.js';
const { db, auth, bucket } = firebaseServices();
const origins = (process.env.FRONTEND_ORIGINS || '')
  .split(',')
  .map((s) => s.trim().replace(/\/$/, ''))
  .filter(Boolean);
if (!origins.length) throw new Error('Set FRONTEND_ORIGINS to the website origin.');
const coachEmails = (process.env.COACH_EMAILS || '')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);
const app = createApp({
  store: firestoreStore(db, bucket),
  verifyToken: (token) => auth.verifyIdToken(token, true),
  origins,
  coachEmails,
});
const labeled = await labelExistingStudySimScripts(db);
console.log(`StudySim folder migration complete: ${labeled} scripts labeled`);
console.log("StealthGPT demo refresh:", await refreshProductDemos(db));
console.log("StealthGPT reference scenes:", await refreshReferenceScenes(db));
console.log("StealthGPT creator cues:", await refreshCreatorCues(db));
console.log("StealthGPT campus demo:", await refreshCampusDemo(db));
console.log("StealthGPT dashboard demo:", await refreshDashboardDemo(db));
console.log("StealthGPT direct essay demo:", await refreshDirectEssayDemo(db));
console.log("StealthGPT GTA finals demo:", await refreshGtaFinalsDemo(db));
console.log("StealthGPT pricing CTA:", await publishPricingCta(db));
console.log("StealthGPT inline pricing CTA:", await movePricingCtaIntoScripts(db));
console.log("Promotion paused and draft saved:", await pausePromotionAndSaveDraft(db));
console.log("StealthGPT homepage CTA:", await publishHomepageCta(db));
const port = Number(process.env.PORT || 3001);
const server = app.listen(port, '0.0.0.0', () =>
  console.log(`Stealth Studio API listening on port ${port}`),
);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
