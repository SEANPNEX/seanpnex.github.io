import { computed } from 'vue'
import { useData } from 'vitepress'
import { TOPIC_LABELS } from '../topics.mjs'

// Component labels by page language (the locale's `lang` in config.mjs).
const TEXT = {
  en: {
    report: 'Read the full report', docs: 'Docs & plugin guide', repo: 'View on GitHub', year: 'Year', role: 'Role', methods: 'Methods', view: 'Selected project view',
    progress: (opened, total) => `${opened} of ${total} modules have notes`,
    pending: (topics) => ` — ${topics} still to come`,
    legend: 'One mark = one curriculum module', written: 'full note', outline: 'outline', planned: 'not started',
    empty: 'Not started yet', source: 'CFA Level II · counted from the notes folder at build time', flashcards: 'Flashcards',
    quiz: 'Quiz', misses: 'Misses',
    filterLabel: 'Filter CFA modules',
    filterAll: 'All', filterWritten: 'Full notes', filterOutline: 'Outlines', filterFlashcards: 'Flashcards', filterQuiz: 'Quiz',
    noFilterMatch: 'No curriculum topics match this filter.',
    completionPct: (opened, total) => `${Math.round((opened / Math.max(1, total)) * 100)}%`,
    studyMode: 'Study mode',
    answersCount: (n) => `${n} hidden answer${n === 1 ? '' : 's'}`,
    revealAll: 'Reveal all',
    hideAll: 'Hide all',
    list: ', ',
  },
  zh: {
    report: '阅读完整报告', docs: '文档与插件指南', repo: '在 GitHub 上查看', year: '年份', role: '角色', methods: '方法', view: '项目精选视图',
    progress: (opened, total) => `${total} 个模块中已有 ${opened} 个写了笔记`,
    pending: (topics) => `——${topics}尚未开始`,
    legend: '一道刻度 = 一个课程模块', written: '完整笔记', outline: '提纲', planned: '未开始',
    empty: '尚未开始', source: 'CFA 二级 · 构建时根据笔记文件夹统计', flashcards: '闪卡',
    quiz: '测验', misses: '错题',
    filterLabel: '筛选 CFA 模块',
    filterAll: '全部', filterWritten: '完整笔记', filterOutline: '提纲', filterFlashcards: '闪卡', filterQuiz: '测验',
    noFilterMatch: '当前筛选条件下没有匹配的专题。',
    completionPct: (opened, total) => `${Math.round((opened / Math.max(1, total)) * 100)}%`,
    studyMode: '练习模式',
    answersCount: (n) => `${n} 处隐藏答案`,
    revealAll: '展开全部',
    hideAll: '全部隐藏',
    list: '、',
  },
  ja: {
    report: 'レポート全文を読む', docs: 'ドキュメント・ガイド', repo: 'GitHub で見る', year: '年', role: '担当', methods: '手法', view: 'プロジェクトの一場面',
    progress: (opened, total) => `${total} モジュール中 ${opened} 件にノートあり`,
    pending: (topics) => `——${topics}はこれから`,
    legend: '目盛り 1 本 = カリキュラムの 1 モジュール', written: '完成ノート', outline: 'アウトライン', planned: '未着手',
    empty: 'まだ始めていません', source: 'CFA レベル II · ビルド時にノートフォルダから集計', flashcards: 'フラッシュカード',
    quiz: 'クイズ', misses: '間違い',
    filterLabel: 'CFA モジュールを絞り込む',
    filterAll: 'すべて', filterWritten: '完成ノート', filterOutline: 'アウトライン', filterFlashcards: 'フラッシュカード', filterQuiz: 'クイズ',
    noFilterMatch: 'この条件に一致するトピックはありません。',
    completionPct: (opened, total) => `${Math.round((opened / Math.max(1, total)) * 100)}%`,
    studyMode: '学習モード',
    answersCount: (n) => `非表示の解答 ${n} 件`,
    revealAll: 'すべて表示',
    hideAll: 'すべて隠す',
    list: '、',
  },
  fr: {
    report: 'Lire le rapport complet', docs: 'Docs et guides', repo: 'Voir sur GitHub', year: 'Année', role: 'Rôle', methods: 'Méthodes', view: 'Vue choisie du projet',
    progress: (opened, total) => `${opened} modules sur ${total} ont des notes`,
    pending: (topics) => ` — ${topics} restent à venir`,
    legend: 'Un trait = un module du programme', written: 'note complète', outline: 'plan', planned: 'pas commencé',
    empty: 'Pas encore commencé', source: 'CFA niveau II · compté à partir du dossier de notes lors du build', flashcards: 'Fiches',
    quiz: 'Quiz', misses: 'Erreurs',
    filterLabel: 'Filtrer les modules CFA',
    filterAll: 'Tout', filterWritten: 'Notes complètes', filterOutline: 'Plans', filterFlashcards: 'Fiches', filterQuiz: 'Quiz',
    noFilterMatch: 'Aucun thème ne correspond à ce filtre.',
    completionPct: (opened, total) => `${Math.round((opened / Math.max(1, total)) * 100)}%`,
    studyMode: 'Mode révision',
    answersCount: (n) => `${n} réponse${n === 1 ? '' : 's'} masquée${n === 1 ? '' : 's'}`,
    revealAll: 'Tout afficher',
    hideAll: 'Tout masquer',
    list: ', ',
  },
}

export function useText() {
  const { lang } = useData()
  const key = computed(() => (TEXT[lang.value] ? lang.value : 'en'))
  return {
    t: computed(() => TEXT[key.value]),
    topic: (name) => TOPIC_LABELS[key.value]?.[name] ?? name,
  }
}
