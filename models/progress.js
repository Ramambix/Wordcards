'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Progress extends Model {
    static associate(models) {
      Progress.belongsTo(models.Card, {
        foreignKey: 'cardId',
        as: 'card'
      });
    }
  }

  Progress.init({
    cardId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true
    },
    repetitions: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    ease: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 2.5
    },
    lastReviewed: {
      type: DataTypes.DATEONLY,
      allowNull: true
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'new'
    }
  }, {
    sequelize,
    modelName: 'Progress'
  });

  return Progress;
};
