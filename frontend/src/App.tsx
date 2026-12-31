import { cardSummary } from './sections';
import ScriptText from './ScriptText';
import ReferenceVideos from './ReferenceVideos';
import FolderNav from './FolderNav';
import FolderDescription, { SimulationDescription } from './FolderDescription';
import { selectedFolder, folderId, subfolderId, folderHref, scriptFolderName, inScriptFolder, scriptPlacements, placementKey } from './folders';
import RichContent from './RichContent';
import { plainText } from './rich-text.js';
import { useEffect, useState, lazy, Suspense } from 'react';
import { FileText, CalendarDays, FilePenLine, Pin, Play, HeartPulse, Activity, Shuffle } from 'lucide-react';
import Shell from './Shell';
import { api } from './api';
import { samples, dateLabel, type Script } from './data';
import { useRealtime } from './realtime';
import { useSession } from './session';
import CoachGate from './CoachGate';
import Login from './Login';
import ScriptActions from './ScriptActions';
import ImageRef from './Images';
import NewBadge from './NewBadge';
import ScriptCardMenu from './ScriptCardMenu';
const Editor = lazy(() => import('./Editor'));
const PotentialVideos = lazy(() => import('./PotentialVideos'));
const ideaRequest = (path: string, options: RequestInit = {}) =>
  api(path, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
type Record = Script & {
  status: 'draft' | 'published' | 'archived';
  revision: number;
  updatedAt: string;
  updatedBy?: string;
};
function useLoad<T>(path: string, version = 0, enabled = true, autoRefresh = false) {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const refresh = () => setRefreshVersion(v => v + 1);
  useEffect(() => {
    if (!enabled || !autoRefresh) return;
    const refreshVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    const timer = setInterval(refreshVisible, 30000);
    window.addEventListener('focus', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => { clearInterval(timer); window.removeEventListener('focus', refreshVisible); document.removeEventListener('visibilitychange', refreshVisible); };
  }, [enabled, autoRefresh]);
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!enabled) {
      setData(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setError('');
    setLoading(true);
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal })
      .then((value) => {
        if (!cancelled) setData(value);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Couldn’t load this page.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [path, version, enabled, refreshVersion]);
  return { data, error, loading: loading && !data, refreshing: loading, refresh };
}
function Card({
  s,
  draft = false,
  archived = false,
  onPinChange = () => {},
}: {
  s: Script & { updatedAt?: string; updatedBy?: string };
  draft?: boolean;
  archived?: boolean;
  onPinChange?: () => void;
}) {
  const { coach } = useSession();
  const canPin = coach && !draft && !archived && !s.sample;
  return (
    <div className={canPin ? 'script-card-wrap has-card-menu' : 'script-card-wrap'}>
    <a className="script-card" href={draft ? `/drafts/${s.id}` : `/scripts/${s.id}`}>
      <div className="card-top">
        <span className="file-icon">
          {draft ? <FilePenLine size={22} /> : <FileText size={22} />}
        </span>
        <div className="card-badges">
          {!draft && !archived && s.urgent && (
            <span className="urgent-badge">
              <Pin size={12} />
              URGENT
            </span>
          )}
          {archived ? (
            <span className="sample-tag">ARCHIVED</span>
          ) : draft ? (
            <span className="sample-tag">DRAFT</span>
          ) : s.sample ? (
            <span className="sample-tag">SAMPLE</span>
          ) : (
            <NewBadge date={s.createdAt} />
          )}
        </div>
      </div>
      <span className="folder-label">{scriptPlacements(s).map(place => scriptFolderName(place.folder, place.subfolder)).join(' · ')}</span>
      <h2>{s.title || 'Untitled script'}</h2>
      <p>{cardSummary(s) || (draft ? 'This script is a work in progress.' : '')}</p>
      {draft && <div className="draft-author">Last saved by {s.updatedBy || s.author}</div>}
      <div className="card-bottom">
        <span>
          <CalendarDays size={14} />
          {dateLabel(draft ? s.updatedAt || s.createdAt : s.createdAt)}
        </span>
        <span className="open-label">{draft ? 'Edit draft' : 'Read script'}</span>
      </div>
    </a>
    {canPin && <ScriptCardMenu script={s} onChange={onPinChange} />}
    </div>
  );
}
function Library() {
  const [pinVersion, setPinVersion] = useState(0);
  const active = selectedFolder(new URLSearchParams(location.search).get('folder'));
  const child =
    subfolderId(new URLSearchParams(location.search).get('subfolder'), active);
  const live = useRealtime('published');
  const { data, error, loading } = useLoad<Record[]>('/api/scripts', live.version + pinVersion);
  const records = data || [];
  const visible = (
    active === 'all'
      ? [...records]
      : records.filter(
          (s) => inScriptFolder(s, active, child),
        )
  ).sort(
    (a, b) =>
      Number(b.urgent === true) - Number(a.urgent === true) ||
      (active === 'first-10'
        ? a.createdAt.localeCompare(b.createdAt)
        : b.createdAt.localeCompare(a.createdAt)),
  );
  return (
    <main className="library">
      <div className="page-heading">
        <div>
          <div className="eyebrow">THE CREATOR LIBRARY</div>
          <h1>Good videos start here.</h1>
          <p>Your next script, all in one place.</p>
        </div>
        <span className="count">
          {visible.length} {visible.length === 1 ? 'script' : 'scripts'}
        </span>
      </div>
      <FolderNav records={records} active={active} child={child} />
      {active !== 'all' && (
        <div className="folder-selection">
          <h2>{scriptFolderName(active, child)}</h2>
          <a href={folderHref('/post', active, child)}>Post to this folder</a>
        </div>
      )}
      {active !== 'all' && <FolderDescription folder={active} subfolder={child} editable />}
      {active === 'study-sim' && (
        <a className="study-simulation-callout" href="/simulations">
          <span className="simulation-icon"><Play size={20} aria-hidden="true" /></span>
          <span>
            <strong>Simulation</strong>
            <span>Before filming, open the simulations for video examples and recording instructions.</span>
          </span>
          <span aria-hidden="true">→</span>
        </a>
      )}
      {error && (
        <p className="notice error" role="alert">
          {error} <button onClick={() => location.reload()}>Try again</button>
        </p>
      )}
      {live.error && <p className="realtime-notice">{live.error}</p>}
      {loading ? (
        <p className="loading">Loading scripts…</p>
      ) : !error && visible.length ? (
        <div className="grid">
          {visible.map((s) => (
            <Card key={s.id} s={s} onPinChange={() => setPinVersion(v => v + 1)} />
          ))}
        </div>
      ) : !error && active !== 'all' ? (
        <div className="empty-banner">
          <FileText size={23} />
          <div>
            <strong>No scripts in this folder yet.</strong>
            <p>Coaches can choose this folder when posting a script.</p>
          </div>
        </div>
      ) : !error ? (
        <>
          <div className="empty-banner">
            <FileText size={23} />
            <div>
              <strong>Your library is ready for its first script.</strong>
              <p>Approved coaches can publish using Post script.</p>
            </div>
          </div>
          <div className="section-title">
            <h2>Take a look around</h2>
            <span>Example scripts · for preview</span>
          </div>
          <div className="grid">
            {samples.map((s) => (
              <Card key={s.id} s={s} />
            ))}
          </div>
        </>
      ) : null}
      <div className="library-footer">
        <span className="line" />
        <span>Made by Waleed Shammarez</span>
        <span className="line" />
      </div>
    </main>
  );
}
function Simulations() {
  const options = [
    {
      title: 'EXCUSE ME???',
      subtitle: 'The potassium cold call',
      description: 'A chaotic nursing-class opener turns into a visual lesson on shifting potassium into cells versus removing it from the body.',
      href: '/simulations/studysim-tutor.html?take=excuse-me',
      Icon: Activity,
      number: '01',
      references: [{ label: 'Video inspiration · Creator delivery', url: 'https://www.tiktok.com/@tristentalkstips/video/7693627355075497236?is_from_webapp=1&sender_device=pc&web_id=7601324424528561665' }],
    },
    {
      title: 'Eat the Patient',
      subtitle: 'The anaphylaxis cold call',
      description: 'A wild mnemonic cold open leads into an animated walkthrough of airway swelling and falling blood pressure.',
      href: '/simulations/studysim-tutor.html?take=eat-the-patient',
      Icon: HeartPulse,
      number: '02',
      references: [{ label: 'Video inspiration · Creator delivery', url: 'https://www.tiktok.com/@mia.offrecord/video/7686987281701391629?is_from_webapp=1&sender_device=pc&web_id=7601324424528561665' }],
    },
    {
      title: 'QUICK FINGER THE PATIENT',
      subtitle: 'The capillary-refill cold call',
      description: 'A chaotic bedside instruction turns into a quick visual lesson on capillary refill and peripheral perfusion.',
      href: '/simulations/studysim-tutor.html?take=quick-finger',
      Icon: Activity,
      number: '03',
      references: [
        { label: 'StudySim format inspiration 1', url: 'https://www.instagram.com/reels/DdcYmFFSMLW/' },
        { label: 'StudySim format inspiration 2', url: 'https://www.instagram.com/reels/DeKcw9sNe4U/' },
        { label: 'StudySim format inspiration 3', url: 'https://www.instagram.com/reels/DdcBc2Dv6Pz/' },
      ],
    },
    {
      title: 'THE BLADDER???',
      subtitle: 'Urinary system · Anatomy',
      description: 'A brutally funny anatomy correction: kidneys produce urine; the bladder stores it. Includes a progressive urinary-system whiteboard.',
      href: '/simulations/studysim-tutor.html?take=urinary-system',
      Icon: Activity,
      number: '05',
      references: [{ label: 'Video inspiration · StudySim quiz format', url: 'https://vt.tiktok.com/ZSGonLgrr/' }],
    },
    {
      title: 'THE CELL GROUP CHAT',
      subtitle: 'The animal-cell study session',
      description: 'A casual group-chat analogy turns the nucleus, DNA, mitochondria, ribosomes and cell membrane into memorable characters.',
      href: '/simulations/studysim-tutor.html?take=cell-group-chat',
      Icon: Activity,
      number: '04',
      references: [{ label: 'Video inspiration · StudySim lesson format', url: 'https://www.tiktok.com/@celin.enotes/video/7715595594940599582' }],
    },
    {
      title: 'Random Exam Challenge',
      subtitle: 'Day 1 · Nursing',
      description: 'Roll the subject, pages, deadline and grade. Then drag in sample slides, set the exam date and film a scrolling study plan and practice quiz. Press Space for each shot.',
      href: '/simulations/random-exam.html',
      Icon: Shuffle,
      number: '06',
      references: [{ label: 'Video inspiration · Random exam challenge', url: 'https://www.tiktok.com/player/v1/7717723272388857118' }],
    },
  ];
  return (
    <main className="library simulations-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">STUDYSIM · INTERACTIVE DEMOS</div>
          <h1>Choose a simulation.</h1>
          <p>Follow the tutor’s cues as you film. For your final shot, point directly at the StudySim logo and hold the frame so viewers can read studysim.ai.</p>
        </div>
        <span className="count">{options.length} simulations</span>
      </div>
      <SimulationDescription />
      <div className="simulation-grid">
        {options.map(({ title, subtitle, description, href, Icon, number, references }) => (
          <article className="simulation-card" key={title}>
            <div className="simulation-card-top">
              <span className="simulation-number">{number}</span>
              <span className="simulation-icon"><Icon size={22} /></span>
            </div>
            <div className="simulation-kicker">{subtitle}</div>
            <h2>{title}</h2>
            <p>{description}</p>
            <ReferenceVideos references={references} />
            <a className="simulation-launch" href={href}><Play size={16} fill="currentColor" /> Open simulation</a>
          </article>
        ))}
      </div>
      <div className="library-footer">
        <span className="line" />
        <span>Made by Waleed Shammarez</span>
        <span className="line" />
      </div>
    </main>
  );
}
function Drafts() {
  const active = selectedFolder(new URLSearchParams(location.search).get('folder'));
  const child =
    subfolderId(new URLSearchParams(location.search).get('subfolder'), active);
  const { coach } = useSession();
  const live = useRealtime('draft', coach);
  const { data, error, loading, refreshing, refresh } = useLoad<Record[]>('/api/drafts', live.version, coach, true);
  const records = data || [];
  const visible =
    active === 'all'
      ? records
      : records.filter(
          (s) => inScriptFolder(s, active, child),
        );
  return (
    <CoachGate>
      <main className="library">
        <div className="page-heading">
          <div>
            <div className="eyebrow">COACH WORKSPACE</div>
            <h1>Script drafts</h1>
            <p>Saved drafts from every coach, in one shared workspace.</p>
          </div>
          <div className="draft-list-tools">
            <span className="count">{visible.length} of {records.length} team drafts</span>
            <button type="button" className="secondary" disabled={refreshing} onClick={refresh}>{refreshing ? 'Refreshing…' : 'Refresh drafts'}</button>
          </div>
        </div>
        <FolderNav records={records} active={active} child={child} base="/drafts" />
        {active !== 'all' && <p className="draft-filter-notice">Showing drafts in {scriptFolderName(active, child)}. <a href="/drafts">Show all team drafts</a></p>}
        {active !== 'all' && (
          <div className="folder-selection">
            <h2>{scriptFolderName(active, child)}</h2>
            <a href={folderHref('/post', active, child)}>Start a draft here</a>
          </div>
        )}
        {active !== 'all' && <FolderDescription folder={active} subfolder={child} editable />}
        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}
        {live.error && <p className="realtime-notice">{live.error}</p>}
        {loading ? (
          <p>Loading drafts…</p>
        ) : visible.length ? (
          <div className="grid">
            {visible.map((s) => (
              <Card key={s.id} s={s} draft />
            ))}
          </div>
        ) : !error ? (
          <div className="empty-banner">
            <FilePenLine size={24} />
            <div>
              <strong>{active === 'all' ? 'No saved team drafts yet.' : 'No drafts in this folder.'}</strong>
              <p>Start writing a script. It autosaves here for every approved coach after a short pause.</p>
              <a className="button" href="/post" style={{ marginTop: 14 }}>
                Create a script
              </a>
            </div>
          </div>
        ) : null}
        <p className="draft-privacy">
          Drafts are visible only to approved coaches. Publishing makes a script available to
          everyone.
        </p>
      </main>
    </CoachGate>
  );
}
function ArchiveLibrary() {
  const { coach } = useSession();
  const live = useRealtime('archived', coach);
  const { data, error, loading } = useLoad<Record[]>('/api/archive', live.version, coach);
  const active = selectedFolder(new URLSearchParams(location.search).get('folder'));
  const child = subfolderId(new URLSearchParams(location.search).get('subfolder'), active);
  const records = data || [];
  const visible = records.filter(s => active === 'all' || (inScriptFolder(s, active, child)));
  return <CoachGate><main className="library">
    <div className="page-heading"><div>
      <div className="eyebrow">COACH WORKSPACE</div>
      <h1>Archived scripts</h1>
      <p>Old scripts, saved for later. Open a script to restore it.</p>
    </div><span className="count">{visible.length} archived</span></div>
    <FolderNav records={records} active={active} child={child} base="/archive" />
    {active !== 'all' && <>
      <div className="folder-selection"><h2>{scriptFolderName(active, child)}</h2></div>
      <FolderDescription folder={active} subfolder={child} editable />
    </>}
    {error && <p className="notice error" role="alert">{error}</p>}
    {live.error && <p className="realtime-notice">{live.error}</p>}
    {loading ? <p>Loading archive…</p> : visible.length ? <div className="grid">{visible.map(s => <Card key={s.id} s={s} archived />)}</div> : !error ? <div className="empty-banner"><FileText size={24}/><div><strong>No archived scripts here.</strong><p>Open a published script and choose Archive script to save it here.</p></div></div> : null}
    <p className="draft-privacy">Archived scripts are visible only to approved coaches. Restoring a published script makes it public again.</p>
  </main></CoachGate>;
}
function Body({ s }: { s: Script }) {
  return (
    <>
      <FolderDescription folder={folderId(s.folder)} subfolder={subfolderId(s.subfolder, folderId(s.folder))} />
      <ReferenceVideos references={s.references} />
      <RichContent className="reader-summary" value={s.summary} />
      <div className="script-folder-links">
        {scriptPlacements(s).map(place => (
          <a className="reader-folder" key={placementKey(place)} href={folderHref('/', place.folder, place.subfolder)}>
            {scriptFolderName(place.folder, place.subfolder)}
          </a>
        ))}
      </div>
      <div className="script-body">
        {s.blocks.map((b, i) =>
          b.type === 'text' ? (
            <ScriptText key={i} text={b.text} section={b.section} audio={b.audio} />
          ) : (
            <figure key={i}>
              <ImageRef id={b.assetId} caption={plainText(b.caption)} />
              {b.caption && (
                <figcaption>
                  <RichContent value={b.caption} />
                </figcaption>
              )}
            </figure>
          ),
        )}
      </div>
      {plainText(s.notes).trim() && (
        <aside className="notes">
          <div className="eyebrow">NOTES</div>
          <RichContent value={s.notes} />
        </aside>
      )}
    </>
  );
}
function Reader({ id }: { id: string }) {
  const { coach } = useSession();
  const archiveLive = useRealtime('archived', coach);
  const sample = samples.find((s) => s.id === id);
  const live = useRealtime('published', !sample);
  const { data, error, loading } = useLoad<Record>(`/api/scripts/${id}`, live.version + archiveLive.version, !sample);
  const s = sample || data;
  if (!sample && !error && data?.status === 'draft') {
    return (
      <main className="reader">
        <a className="back" href="/drafts">Back to drafts</a>
        <p>This script is now a draft. <a href={`/drafts/${id}`}>Open draft</a></p>
      </main>
    );
  }
  return (
    <main className="reader">
      <a className="back" href={data?.status === 'archived' ? '/archive' : '/'}>
        {data?.status === 'archived' ? 'Back to archive' : 'Back to scripts'}
      </a>
      {!sample && error ? (
        <p className="notice error" role="alert">
          {error}
        </p>
      ) : !s ? (
        <p>{loading ? 'Loading script…' : 'Script unavailable.'}</p>
      ) : (
        <>
          <div className="reader-tools">
            <div className="eyebrow">{s.sample ? 'SAMPLE SCRIPT' : 'CREATOR SCRIPT'}</div>
            {coach && !s.sample && (
              <ScriptActions
                id={s.id}
                title={s.title}
                revision={s.revision || 0}
                editHref={data?.status === 'archived' ? undefined : `/scripts/${id}/edit`}
                archived={data?.status === 'archived'}
                canMoveToDraft={data?.status === 'published'}
                duplicateSource={data?.status === 'published' ? s : undefined}
                afterDelete={data?.status === 'archived' ? '/archive' : '/'}
              />
            )}
          </div>
          {data?.status === 'archived' && <p className="notice">Archived · visible only to coaches. Restore this script before editing it.</p>}
          <h1>{s.title}</h1>
          {s.urgent && data?.status !== 'archived' && (
            <span className="urgent-badge">
              <Pin size={14} />
              Urgent · pinned
            </span>
          )}
          <div className="byline">
            Posted {dateLabel(s.createdAt)} <span>·</span>
            {s.author}
          </div>
          <Body s={s} />
        </>
      )}
    </main>
  );
}
function Edit({ id, mode }: { id: string; mode: 'draft' | 'published' }) {
  const { coach, user } = useSession();
  const { data, error, loading } = useLoad<Record>(`/api/scripts/${id}`, 0, coach);
  return (
    <CoachGate>
      {error ? (
        <main className="reader">
          <a className="back" href={mode === 'draft' ? '/drafts' : '/'}>
            Back to scripts
          </a>
          <p className="notice error" role="alert">
            {error}
          </p>
        </main>
      ) : loading || !data ? (
        <main className="reader">Loading script…</main>
      ) : data.status !== mode ? (
        <main className="reader">
          <p>
            This script is now {data.status}. <a href={data.status === 'draft' ? `/drafts/${id}` : `/scripts/${id}`}>
              {data.status === 'draft' ? 'Open draft' : 'Open script'}
            </a>
          </p>
        </main>
      ) : (
        <Editor author={user?.displayName || user?.email || 'Coach'} mode={mode} initial={data} />
      )}
    </CoachGate>
  );
}
function NewScript() {
  const { user } = useSession();
  return (
    <CoachGate>
      <Editor
        initialFolder={folderId(new URLSearchParams(location.search).get('folder'))}
        initialSubfolder={subfolderId(
          new URLSearchParams(location.search).get('subfolder'),
          folderId(new URLSearchParams(location.search).get('folder')),
        )}
        author={user?.displayName || user?.email || 'Coach'}
      />
    </CoachGate>
  );
}
export default function App() {
  const path = location.pathname.replace(/\/$/, '') || '/';
  let page: React.ReactNode;
  if (path === '/') page = <Library />;
  else if (path === '/drafts') page = <Drafts />;
  else if (path === '/simulations') page = <Simulations />;
  else if (path === '/archive') page = <ArchiveLibrary />;
  else if (path === '/ideas')
    page = (
      <CoachGate>
        <PotentialVideos request={ideaRequest} />
      </CoachGate>
    );
  else if (path === '/post') page = <NewScript />;
  else if (path === '/login') page = <Login />;
  else if (/^\/scripts\/[^/]+\/edit$/.test(path))
    page = <Edit id={path.split('/')[2]} mode="published" />;
  else if (/^\/drafts\/[^/]+$/.test(path)) page = <Edit id={path.split('/')[2]} mode="draft" />;
  else if (/^\/scripts\/[^/]+$/.test(path)) page = <Reader id={path.split('/')[2]} />;
  else
    page = (
      <main className="reader">
        <h1>Page not found</h1>
        <a href="/">Back to scripts</a>
      </main>
    );
  return (
    <Shell>
      <Suspense fallback={<main className="reader">Loading editor…</main>}>{page}</Suspense>
    </Shell>
  );
}

