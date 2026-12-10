export const SEED_CARDS = [
  {
    id: 1,
    word: 'apprendre',
    translation: 'учить, изучать',
    language: 'fr',
    partOfSpeech: 'verb',
    example: "J'apprends le français.",
    difficulty: 'medium'
  },
  {
    id: 2,
    word: 'flashcard',
    translation: 'карточка',
    language: 'en',
    partOfSpeech: 'noun',
    example: 'I review ten flashcards every morning.',
    difficulty: 'easy'
  },
  {
    id: 3,
    word: 'gehen',
    translation: 'идти, ходить',
    language: 'de',
    partOfSpeech: 'verb',
    example: 'Ich gehe zur Schule.',
    difficulty: 'hard'
  }
];

export const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
  { value: 'es', label: 'Español' },
  { value: 'it', label: 'Italiano' }
];

export const PARTS_OF_SPEECH = ['noun', 'verb', 'adjective', 'adverb', 'phrase'];
export const POS_LABELS = {
  noun: 'существительное',
  verb: 'глагол',
  adjective: 'прилагательное',
  adverb: 'наречие',
  phrase: 'фраза'
};
export const DIFFICULTIES = ['easy', 'medium', 'hard'];
export const DIFFICULTY_LABELS = {
  easy: 'легко',
  medium: 'средне',
  hard: 'сложно'
};

export const STORAGE_KEY = 'wordcards.lab4';
export const EMPTY_FORM = {
  word: '',
  translation: '',
  language: 'en',
  partOfSpeech: 'noun',
  example: '',
  difficulty: 'medium'
};
