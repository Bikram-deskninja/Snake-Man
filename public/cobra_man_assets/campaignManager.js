/**
 * Cobra-Man: Venom Strike — Campaign & Chapter Manager
 * Persists unlockedChapter (1–6), brokenSeals (0–6), completedChapters,
 * currentChapter, and unlockedPowers in localStorage.
 */
import { STORY_CHAPTERS } from './storyData.js';

export const CAMPAIGN_STORAGE_KEY = 'cobra_man_campaign_v1';

const TOTAL_CHAPTERS = STORY_CHAPTERS.length; // 6

export const BOSS_SUPER_SKILL_IDS = [
  'fang_breaker', // Level 1: Shadow Fang
  'serpent_spit', // Level 2: The Armory Warden
  'venom_parry',  // Level 3: Bio-Lab Abomination
  'coil_storm',   // Level 4: Iron Viper Mech
  'tidal_venom',  // Level 5: Dock Captain Vane
];

export const BOSS_SKILL_BY_LEVEL = {
  1: 'fang_breaker',
  2: 'serpent_spit',
  3: 'venom_parry',
  4: 'coil_storm',
  5: 'tidal_venom',
};

function defaultState() {
  return {
    unlockedChapter: 1,
    currentChapter: 1,
    brokenSeals: 0,
    completedChapters: [],
    unlockedPowers: [],
    runUnlockedSkills: [],
  };
}

function clampChapter(id) {
  const n = Math.floor(Number(id) || 1);
  return Math.max(1, Math.min(TOTAL_CHAPTERS, n));
}

export class CampaignManager {
  constructor(storageKey = CAMPAIGN_STORAGE_KEY) {
    this.storageKey = storageKey;
    this.state = this._load();
  }

  _load() {
    try {
      const raw = JSON.parse(localStorage.getItem(this.storageKey) || 'null');
      let standaloneSkills = [];
      try {
        const s = JSON.parse(localStorage.getItem('runUnlockedSkills') || '[]');
        if (Array.isArray(s)) standaloneSkills = s;
      } catch (_) {}
      if (!raw || typeof raw !== 'object') {
        const ds = defaultState();
        ds.runUnlockedSkills = [...new Set(standaloneSkills.filter(id => BOSS_SUPER_SKILL_IDS.includes(id)))];
        return ds;
      }
      const completed = Array.isArray(raw.completedChapters)
        ? [...new Set(raw.completedChapters.map(clampChapter))].sort((a, b) => a - b)
        : [];
      const unlockedPowers = Array.isArray(raw.unlockedPowers)
        ? [...new Set(raw.unlockedPowers.filter(p => typeof p === 'string' && p.length > 0))]
        : [];
      const mergedSkills = [
        ...(Array.isArray(raw.runUnlockedSkills) ? raw.runUnlockedSkills : []),
        ...standaloneSkills,
      ];
      const runUnlockedSkills = [...new Set(mergedSkills.filter(id => BOSS_SUPER_SKILL_IDS.includes(id)))];
      const unlockedChapter = Math.max(
        clampChapter(raw.unlockedChapter),
        completed.length > 0 ? Math.min(TOTAL_CHAPTERS, Math.max(...completed) + 1) : 1
      );
      return {
        unlockedChapter,
        currentChapter: Math.min(unlockedChapter, clampChapter(raw.currentChapter || unlockedChapter)),
        brokenSeals: Math.min(TOTAL_CHAPTERS, Math.max(completed.length, Math.floor(Number(raw.brokenSeals) || 0))),
        completedChapters: completed,
        unlockedPowers,
        runUnlockedSkills,
      };
    } catch (_) {
      return defaultState();
    }
  }

  _persist() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.state));
      localStorage.setItem('runUnlockedSkills', JSON.stringify(this.state.runUnlockedSkills || []));
    } catch (_) {}
  }

  getProgress() {
    return {
      ...this.state,
      completedChapters: [...this.state.completedChapters],
      unlockedPowers: [...this.state.unlockedPowers],
      runUnlockedSkills: [...this.state.runUnlockedSkills],
    };
  }

  isChapterUnlocked(chapterId) {
    return clampChapter(chapterId) <= this.state.unlockedChapter;
  }

  isChapterCompleted(chapterId) {
    return this.state.completedChapters.includes(clampChapter(chapterId));
  }

  startChapter(chapterId) {
    const id = clampChapter(chapterId);
    if (!this.isChapterUnlocked(id)) return null;
    this.state.currentChapter = id;
    this._persist();
    return STORY_CHAPTERS[id - 1];
  }

  completeChapterBoss(chapterId) {
    const id = clampChapter(chapterId);
    const ch = STORY_CHAPTERS[id - 1];
    if (!ch) return { alreadyCompleted: false, nextChapterId: null, chapter: null };
    const alreadyCompleted = this.state.completedChapters.includes(id);
    if (!alreadyCompleted) {
      this.state.completedChapters.push(id);
      this.state.completedChapters.sort((a, b) => a - b);
    }
    this.state.brokenSeals = this.state.completedChapters.length;
    if (ch.powerUnlocked && !this.state.unlockedPowers.includes(ch.powerUnlocked)) {
      this.state.unlockedPowers.push(ch.powerUnlocked);
    }
    if (id >= 1 && id <= 5) {
      const skillId = BOSS_SKILL_BY_LEVEL[id];
      let unlocked = [];
      try {
        const raw = JSON.parse(localStorage.getItem('runUnlockedSkills') || '[]');
        if (Array.isArray(raw)) unlocked = [...new Set(raw.filter(s => BOSS_SUPER_SKILL_IDS.includes(s)))];
      } catch (_) {}
      if (Array.isArray(this.state.runUnlockedSkills)) {
        for (const sid of this.state.runUnlockedSkills) {
          if (BOSS_SUPER_SKILL_IDS.includes(sid) && !unlocked.includes(sid)) unlocked.push(sid);
        }
      }
      if (skillId && !unlocked.includes(skillId)) {
        unlocked.push(skillId);
        try { localStorage.setItem('runUnlockedSkills', JSON.stringify(unlocked)); } catch (_) {}
      }
      this.state.runUnlockedSkills = unlocked;
    } else if (id === 6) {
      // New Game+ reset after Level 6 clear
      this.state.runUnlockedSkills = [];
      try { localStorage.setItem('runUnlockedSkills', '[]'); } catch (_) {}
    }
    const nextChapterId = id < TOTAL_CHAPTERS ? id + 1 : null;
    if (nextChapterId && nextChapterId > this.state.unlockedChapter) {
      this.state.unlockedChapter = nextChapterId;
    }
    this.state.currentChapter = nextChapterId || TOTAL_CHAPTERS;
    this._persist();
    return {
      alreadyCompleted,
      nextChapterId,
      chapter: ch,
      progress: this.getProgress(),
    };
  }

  getNextChapterId(fromChapterId) {
    const id = clampChapter(fromChapterId);
    return id < TOTAL_CHAPTERS ? id + 1 : null;
  }

  resetProgress() {
    this.state = defaultState();
    this._persist();
    return this.getProgress();
  }
}
