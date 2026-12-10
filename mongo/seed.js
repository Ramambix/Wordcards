const WordCard = require('./models/WordCard');

const DEMO_CARDS = [
  {
    word: 'apprendre',
    translation: 'учить, изучать',
    language: 'fr',
    partOfSpeech: 'verb',
    example: "J'apprends le français.",
    difficulty: 'medium',
    tags: ['verb', 'a1', 'school'],
    conjugation: {
      je: 'apprends',
      tu: 'apprends',
      il: 'apprend',
      nous: 'apprenons',
      vous: 'apprenez',
      ils: 'apprennent'
    },
    progress: {
      repetitions: 3,
      ease: 2.5,
      lastReviewed: new Date('2026-09-10'),
      status: 'learning'
    },
    notes: [{ text: 'Неправильный глагол 3 группы' }]
  },
  {
    word: 'flashcard',
    translation: 'карточка',
    language: 'en',
    partOfSpeech: 'noun',
    example: 'I review ten flashcards every morning.',
    difficulty: 'easy',
    tags: ['noun', 'study'],
    conjugation: null,
    progress: {
      repetitions: 8,
      ease: 2.8,
      lastReviewed: new Date('2026-09-14'),
      status: 'review'
    },
    notes: []
  },
  {
    word: 'gehen',
    translation: 'идти, ходить',
    language: 'de',
    partOfSpeech: 'verb',
    example: 'Ich gehe zur Schule.',
    difficulty: 'hard',
    tags: ['verb', 'a1', 'motion'],
    conjugation: {
      je: 'gehe',
      tu: 'gehst',
      il: 'geht',
      nous: 'gehen',
      vous: 'geht',
      ils: 'gehen'
    },
    progress: {
      repetitions: 1,
      ease: 2.1,
      lastReviewed: new Date('2026-09-15'),
      status: 'new'
    },
    notes: [{ text: 'Сильный глагол, 2-я форма ging' }]
  }
];

async function seedMongoCards() {
  for (const card of DEMO_CARDS) {
    await WordCard.updateOne(
      { word: card.word, language: card.language },
      { $setOnInsert: card },
      { upsert: true }
    );
  }
}

module.exports = { seedMongoCards };
