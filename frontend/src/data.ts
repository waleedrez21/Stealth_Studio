import type { FolderPlacement } from './folders';
import type { AudioChoice } from './AudioEditor';
import type { SectionLabel } from './sections';
export type Block =
  | { type: 'text'; text: string; section?: SectionLabel; audio?: AudioChoice }
  | { type: 'image'; assetId: string; caption: string };
export type Script = {
  id: string;
  title: string;
  summary: string;
  blocks: Block[];
  notes: string;
  author: string;
  createdAt: string;
  sample?: boolean;
  folder?: string;
  subfolder?: string;
  additionalFolders?: FolderPlacement[];
  urgent?: boolean;
  references?: { label: string; url: string }[];
  revision?: number;
};
export const samples: Script[] = [
  {
    id: 'sample-1',
    title: 'The problem → the reveal',
    summary: 'Start with a familiar frustration. Show the product solving it in one clean take.',
    blocks: [
      {
        type: 'text',
        text: 'ON-SCREEN TEXT\nI wish I knew about this sooner.\n\nHOOK\nYou know that moment when you’ve spent way too long doing something that should be simple?\n\nSCRIPT\nShow the problem first. Then introduce the product and demonstrate one useful feature. Keep the explanation focused on what changed for you.\n\nCTA\nTry it for yourself — link in bio.',
      },
    ],
    notes:
      'Film vertically. Keep the first shot tight and the hook under 3 seconds. Replace the example wording with your own experience.',
    author: 'Sample script',
    createdAt: '2026-10-07T12:00:00Z',
    sample: true,
  },
  {
    id: 'sample-2',
    title: 'A day in my workflow',
    summary: 'Bring the viewer along for a real task, from your first step to the finished result.',
    blocks: [
      {
        type: 'text',
        text: 'HOOK\nCome with me while I get this done.\n\nSCRIPT\nFilm three short moments: your starting point, the product in use, and the final result. Use a voiceover to connect the clips.\n\nON-SCREEN TEXT\nStep 1: Get organized.\nStep 2: Put it to work.\nStep 3: See the result.\n\nCTA\nSave this for your next work session.',
      },
    ],
    notes:
      'Use natural light and record your screen clearly. Keep private information out of the frame.',
    author: 'Sample script',
    createdAt: '2026-10-06T12:00:00Z',
    sample: true,
  },
  {
    id: 'sample-3',
    title: 'Three things I actually use',
    summary: 'A simple list format with a quick visual demonstration for every point.',
    blocks: [
      {
        type: 'text',
        text: 'HOOK\nThree things I use almost every day.\n\nSCRIPT\nChoose three features you have actually tried. For each one, name the benefit, show it in action, and explain when you use it.\n\nCTA\nWhich one would you try first?',
      },
    ],
    notes: 'Keep each point short. Add captions and let the demo do most of the explaining.',
    author: 'Sample script',
    createdAt: '2026-10-05T12:00:00Z',
    sample: true,
  },
];
export function dateLabel(value: string) {
  return new Date(value).toLocaleDateString('en-CA', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'America/Toronto',
  });
}
