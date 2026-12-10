'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Cards', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      word: {
        type: Sequelize.STRING,
        allowNull: false
      },
      translation: {
        type: Sequelize.STRING,
        allowNull: false
      },
      language: {
        type: Sequelize.STRING,
        allowNull: false
      },
      partOfSpeech: {
        type: Sequelize.STRING,
        allowNull: false
      },
      example: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      conjugation: {
        type: Sequelize.JSON,
        allowNull: true
      },
      deckId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'Decks',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });

    await queryInterface.addIndex('Cards', ['word', 'language'], {
      unique: true,
      name: 'cards_word_language_unique'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('Cards');
  }
};
