import type { AppSettings, NoteFolder, RichNote, TimetableEntry, TomorrowTask } from '../types';

export function getTomorrowDateStr(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function getTodayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export const DEFAULT_TIMETABLE: TimetableEntry[] = [
  {
    id: 'tt-freshup-morning',
    title: 'Fresh-up & Morning Prep',
    startTime: '8:30 AM',
    endTime: '9:25 AM',
    category: 'break',
    color: 'teal',
    notes: 'Hydrate, stretch, and set focus for the day.',
    completed: false,
    order: 0,
  },
  {
    id: 'tt-dsa',
    title: 'DSA Practice',
    startTime: '9:30 AM',
    endTime: '12:20 PM',
    category: 'study',
    color: 'purple',
    notes: 'Data Structures & Algorithms (2h 50m)',
    completed: false,
    order: 1,
  },
  {
    id: 'tt-aptitude',
    title: 'Aptitude',
    startTime: '12:25 PM',
    endTime: '1:00 PM',
    category: 'practice',
    color: 'blue',
    notes: 'Quantitative & Logical Reasoning (35 min)',
    completed: false,
    order: 2,
  },
  {
    id: 'tt-lunch-break',
    title: 'Lunch & Refresh Break',
    startTime: '1:05 PM',
    endTime: '2:55 PM',
    category: 'break',
    color: 'emerald',
    notes: 'Nutritious lunch, power rest, and screen break.',
    completed: false,
    order: 3,
  },
  {
    id: 'tt-ai',
    title: 'Artificial Intelligence',
    startTime: '3:00 PM',
    endTime: '4:30 PM',
    category: 'study',
    color: 'pink',
    notes: 'Learn AI concepts and technologies (1h 30m)',
    completed: false,
    order: 4,
  },
  {
    id: 'tt-evening-break',
    title: 'Short Fresh-up & Tea Break',
    startTime: '4:30 PM',
    endTime: '5:00 PM',
    category: 'break',
    color: 'teal',
    notes: 'Walk, fresh air, and recharge before ML session.',
    completed: false,
    order: 5,
  },
  {
    id: 'tt-ml',
    title: 'Machine Learning',
    startTime: '5:00 PM',
    endTime: '7:00 PM',
    category: 'study',
    color: 'blue',
    notes: 'ML concepts and model building (2 hours)',
    completed: false,
    order: 6,
  },
  {
    id: 'tt-dinner-break',
    title: 'Dinner & Fresh-up Break',
    startTime: '7:00 PM',
    endTime: '8:55 PM',
    category: 'break',
    color: 'amber',
    notes: 'Dinner, relax with family, and reset for project build time.',
    completed: false,
    order: 7,
  },
  {
    id: 'tt-aiml-projects',
    title: 'Projects',
    startTime: '9:00 PM',
    endTime: '10:30 PM',
    category: 'project',
    color: 'purple',
    notes: 'AIML / B.Tech Projects (1h 30m)',
    completed: false,
    order: 8,
  },
  {
    id: 'tt-chatgpt-comm',
    title: 'Communication Practice',
    startTime: '10:40 PM',
    endTime: '11:00 PM',
    category: 'practice',
    color: 'pink',
    notes: 'Speaking with ChatGPT to improve communication',
    completed: false,
    order: 9,
  },
];

export function createDefaultIdeasFolders(): NoteFolder[] {
  const now = new Date().toISOString();
  return [
    { id: 'folder-project', name: 'Project Ideas', color: 'purple', createdAt: now, updatedAt: now },
    { id: 'folder-business', name: 'Business Ideas', color: 'blue', createdAt: now, updatedAt: now },
    { id: 'folder-ai', name: 'AI Ideas', color: 'pink', createdAt: now, updatedAt: now },
    { id: 'folder-personal', name: 'Personal Thoughts', color: 'teal', createdAt: now, updatedAt: now },
    { id: 'folder-future', name: 'Future Plans', color: 'amber', createdAt: now, updatedAt: now },
  ];
}

export function createDefaultIdeasNotes(): RichNote[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'note-welcome-ai',
      folderId: 'folder-ai',
      title: 'RAG Study Assistant Concept',
      contentHtml:
        '<h2>AI Study Companion</h2><p>Build a local-first <b>PDF &amp; Lecture Note RAG assistant</b> for AIML coursework with citation highlighting and quiz generation.</p><ul><li>Use embeddings + vector search</li><li>Generate flashcard summaries</li></ul>',
      pinned: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'note-welcome-project',
      folderId: 'folder-project',
      title: 'B.Tech Capstone Milestones',
      contentHtml:
        '<p>Track dataset collection, baseline model accuracy, and deployment demo UI. Remember to document <u>every experiment</u> in weekly logs.</p>',
      pinned: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createDefaultTasks(): TomorrowTask[] {
  const now = new Date().toISOString();
  const tomorrow = getTomorrowDateStr();
  return [
    {
      id: 'task-sample-1',
      title: 'Revise Graph BFS/DFS & Topological Sort',
      description: 'Solve 4 medium problems and review time-complexity notes.',
      priority: 'High',
      dueDate: tomorrow,
      reminderTime: '09:30',
      completed: false,
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task-sample-2',
      title: 'Prepare ML Experiment Evaluation Metrics',
      description: 'Compare precision-recall and ROC-AUC on validation split.',
      priority: 'Medium',
      dueDate: tomorrow,
      reminderTime: '17:00',
      completed: false,
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app-settings',
  theme: 'dark',
  accent: 'aurora',
  vaultAutoLockMinutes: 5,
  userName: 'Ajay',
  seeded: false,
};
