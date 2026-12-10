'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Card extends Model {
    static associate(models) {
      Card.belongsTo(models.Deck, {
        foreignKey: 'deckId',
        as: 'deck'
      });
      Card.hasOne(models.Progress, {
        foreignKey: 'cardId',
        as: 'progress'
      });
    }

    static findByIdWithRelations(id) {
      return this.findByPk(id, {
        include: this.includeRelations()
      });
    }

    static includeRelations() {
      const { Deck, Progress } = this.sequelize.models;
      return [
        { model: Deck, as: 'deck' },
        { model: Progress, as: 'progress' }
      ];
    }

    toApi() {
      const json = this.toJSON();
      const lastReviewed = json.progress?.lastReviewed
        ? String(json.progress.lastReviewed).slice(0, 10)
        : null;

      return {
        id: json.id,
        word: json.word,
        translation: json.translation,
        language: json.language,
        partOfSpeech: json.partOfSpeech,
        example: json.example,
        difficulty: json.difficulty,
        conjugation: json.conjugation,
        deck: json.deck
          ? {
              id: json.deck.id,
              name: json.deck.name,
              language: json.deck.language
            }
          : null,
        progress: json.progress
          ? {
              repetitions: json.progress.repetitions,
              ease: json.progress.ease,
              lastReviewed,
              status: json.progress.status
            }
          : {
              repetitions: 0,
              ease: 2.5,
              lastReviewed: null,
              status: 'new'
            }
      };
    }
  }

  Card.init({
    word: {
      type: DataTypes.STRING,
      allowNull: false
    },
    translation: {
      type: DataTypes.STRING,
      allowNull: false
    },
    language: {
      type: DataTypes.STRING,
      allowNull: false
    },
    partOfSpeech: {
      type: DataTypes.STRING,
      allowNull: false
    },
    example: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    conjugation: {
      type: DataTypes.JSON,
      allowNull: true
    },
    difficulty: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'medium'
    },
    deckId: {
      type: DataTypes.INTEGER,
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'Card'
  });

  return Card;
};
