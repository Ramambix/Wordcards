'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class LearningProgress extends Model {}

  LearningProgress.init({
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    cardId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    learned: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    learnedAt: {
      type: DataTypes.DATEONLY,
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'LearningProgress',
    indexes: [
      {
        unique: true,
        fields: ['userId', 'cardId']
      }
    ]
  });

  return LearningProgress;
};
