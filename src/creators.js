// Summaries of public material, written by Kineframe. No creator has reviewed or endorsed them.
export const ACCESSED = '2026-12-22';
const yt = id => `https://www.youtube.com/watch?v=${id}`;

export const creators = [
  { id: 'nippard', name: 'Jeff Nippard', role: 'Science-based bodybuilding and strength programs', home: 'https://jeffnippard.com/', channel: 'https://www.youtube.com/@JeffNippard',
    philosophy: 'The official site describes programs built on current training research and his own lifting experience, with the reasoning behind each setup explained.',
    splits: 'The homepage lists programs including a 4 or 5 day powerbuilding system, a push / pull / legs program, and a two-phase, 24-week low-volume, high-intensity bundle.',
    selection: 'The official pages we could read do not spell out exercise selection rules, so none are summarised here.',
    progression: 'Not detailed on the pages we could read. See the official channel and programs for his current guidance.',
    videos: [['Which grip is best for the lats?', yt('s7c2XRX4y70'), '2026-12-21'], ['What really happened in my 30 day biceps case study?', yt('qMtkSRpNrZE'), '2026-12-14']],
    sources: [['jeffnippard.com (homepage)', 'https://jeffnippard.com/', 'undated; © 2026']] },
  { id: 'ethier', name: 'Jeremy Ethier', role: 'Built With Science', home: 'https://builtwithscience.com/', channel: 'https://www.youtube.com/@JeremyEthier',
    philosophy: 'Articles lean on research to compare training choices, and treat progressive overload as the basis of long-term progress.',
    splits: 'A published comparison, developed with researcher Eric Trexler, ranks a 5-day full body split highest, a 6-day push / pull / legs close behind, and a 3-day push / pull / legs lowest. A 4-day upper / lower is framed as time-efficient.',
    selection: 'Full-body routines are built around a short list of compound and isolation movements repeated through the week.',
    progression: 'Double progression: add reps until every set reaches the top of the range, then add a little weight. Extra reps or better form also count as progress.',
    videos: [['The #1 full body routine to build muscle and lose fat', yt('B12MXF0bSFo'), '2025-01-05']],
    sources: [['The best workout split to build muscle', 'https://builtwithscience.com/fitness-tips/best-workout-split-2025/', '2024-11-24, updated 2026-05-28'],
      ['The perfect full body workout routine', 'https://builtwithscience.com/workouts/full-body-workout-routine/', '2026-01-03, updated 2026-05-29'],
      ['Progressive overload techniques', 'https://builtwithscience.com/progressive-overload-techniques', '2022-02-12, updated 2022-08-22']] },
  { id: 'israetel', name: 'Dr. Mike Israetel', role: 'Renaissance Periodization', home: 'https://rpstrength.com/', channel: 'https://www.youtube.com/@RenaissancePeriodization',
    philosophy: 'Training is organised around weekly volume landmarks: enough to grow, but no more than you can recover from.',
    splits: 'The chest guide suggests 2 to 4 sessions per muscle each week for most people; the split follows from that frequency.',
    selection: 'Combine presses and isolation work through a full range of motion. Change an exercise when progress stalls or joints complain.',
    progression: 'Start a block around 4 reps in reserve and work toward 1, adding small amounts of load, reps or sets, then deload.',
    videos: [['The workout routine Dr. Mike actually recommends', yt('tcfO4xwKiZk'), '2026-12-20'], ['How deep should your leg press go?', yt('eStUk6Neff0'), '2026-12-18']],
    sources: [['Progressing for hypertrophy', 'https://rpstrength.com/blogs/articles/progressing-for-hypertrophy', '2018-09-20'],
      ['Complete chest training guide', 'https://rpstrength.com/blogs/articles/chest-hypertrophy-training-tips', '2024-01-03']] },
];

const x = (ex, sets = 3, lo = 8, hi = 12, rest = 90) => ({ ex, sets, lo, hi, rest, weight: 0 });

// Original Kineframe examples from general training principles. Not any creator's program.
export const examples = [
  { id: 'kf-full', name: 'Full body foundations', level: 'Beginner', blurb: 'Two alternating days, three times a week. Leave two or three reps in the tank.',
    days: [{ name: 'Day A', items: [x('goblet'), x('pushup', 3, 6, 15), x('seatedrow', 3, 10, 12), x('bridge', 2, 10, 15, 60), x('plank', 2, 20, 45, 60)] },
      { name: 'Day B', items: [x('legpress', 3, 10, 12, 120), x('press', 3, 8, 12), x('pulldown', 3, 8, 12), x('hinge', 2, 10, 15, 60), x('pallof', 2, 8, 12, 60)] }] },
  { id: 'kf-ul', name: 'Upper / lower', level: 'Intermediate', blurb: 'Four days a week, each muscle twice.',
    days: [{ name: 'Upper', items: [x('bench', 3, 6, 10, 150), x('seatedrow', 3, 8, 12, 120), x('press', 3, 8, 12), x('pulldown', 3, 8, 12), x('curl', 2, 10, 15, 60), x('pushdown', 2, 10, 15, 60)] },
      { name: 'Lower', items: [x('legpress', 4, 8, 12, 150), x('lunge', 3, 8, 12, 120), x('legcurl', 3, 10, 15), x('pullthrough', 2, 10, 15), x('calf', 3, 10, 20, 60), x('crunch', 3, 10, 15, 60)] }] },
  { id: 'kf-ppl', name: 'Cable push / pull / legs', level: 'Intermediate', blurb: 'One station covers most of it.',
    days: [{ name: 'Push', items: [x('cablepress', 3, 8, 12), x('fly', 3, 10, 15), x('cablelateral', 3, 12, 20, 60), x('overhead', 3, 10, 15, 60)] },
      { name: 'Pull', items: [x('pulldown', 3, 8, 12), x('seatedrow', 3, 8, 12), x('facepull', 3, 12, 20, 60), x('cablecurl', 3, 10, 15, 60)] },
      { name: 'Legs', items: [x('goblet', 3, 8, 12, 120), x('extension', 3, 10, 15), x('legcurl', 3, 10, 15), x('kickback', 2, 12, 15, 60), x('calf', 3, 10, 20, 60)] }] },
];
