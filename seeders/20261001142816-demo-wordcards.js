'use strict';

const now = new Date();

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.bulkInsert('Decks', [
      {
        id: 1,
        name: 'Французские глаголы',
        description: 'Базовые глаголы для карточек и спряжения',
        language: 'fr',
        createdAt: now,
        updatedAt: now
      },
      {
        id: 2,
        name: 'English basics',
        description: 'Существительные для ежедневного повторения',
        language: 'en',
        createdAt: now,
        updatedAt: now
      },
      {
        id: 3,
        name: 'Немецкие глаголы',
        description: 'Глаголы и формы спряжения',
        language: 'de',
        createdAt: now,
        updatedAt: now
      }
    ]);

    await queryInterface.sequelize.query(
      `SELECT setval('"Decks_id_seq"', (SELECT MAX(id) FROM "Decks"));`
    );

    await queryInterface.bulkInsert('Cards', [
      {
        id: 1,
        word: 'apprendre',
        translation: 'учить, изучать',
        language: 'fr',
        partOfSpeech: 'verb',
        example: "J'apprends le français.",
        conjugation: JSON.stringify({
          je: 'apprends',
          tu: 'apprends',
          il: 'apprend',
          nous: 'apprenons',
          vous: 'apprenez',
          ils: 'apprennent'
        }),
        difficulty: 'medium',
        deckId: 1,
        createdAt: now,
        updatedAt: now
      },
      {
        id: 2,
        word: 'flashcard',
        translation: 'карточка',
        language: 'en',
        partOfSpeech: 'noun',
        example: 'I review ten flashcards every morning.',
        conjugation: null,
        difficulty: 'easy',
        deckId: 2,
        createdAt: now,
        updatedAt: now
      },
      {
        id: 3,
        word: 'gehen',
        translation: 'идти, ходить',
        language: 'de',
        partOfSpeech: 'verb',
        example: 'Ich gehe zur Schule.',
        conjugation: JSON.stringify({
          ich: 'gehe',
          du: 'gehst',
          er: 'geht',
          wir: 'gehen',
          ihr: 'geht',
          sie: 'gehen'
        }),
        difficulty: 'hard',
        deckId: 3,
        createdAt: now,
        updatedAt: now
      }
    ]);

    await queryInterface.sequelize.query(
      `SELECT setval('"Cards_id_seq"', (SELECT MAX(id) FROM "Cards"));`
    );

    await queryInterface.bulkInsert('Progresses', [
      {
        cardId: 1,
        repetitions: 3,
        ease: 2.5,
        lastReviewed: '2026-09-10',
        status: 'learning',
        createdAt: now,
        updatedAt: now
      },
      {
        cardId: 2,
        repetitions: 8,
        ease: 2.8,
        lastReviewed: '2026-09-14',
        status: 'review',
        createdAt: now,
        updatedAt: now
      },
      {
        cardId: 3,
        repetitions: 1,
        ease: 2.1,
        lastReviewed: '2026-09-15',
        status: 'new',
        createdAt: now,
        updatedAt: now
      }
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('Progresses', null, {});
    await queryInterface.bulkDelete('Cards', null, {});
    await queryInterface.bulkDelete('Decks', null, {});
  }
};
