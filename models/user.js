'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class User extends Model {
    static associate() {
      // Пользователь пока не связан с карточками: каталог общий, доступ режется ролью.
    }

    toSafeJSON() {
      return {
        id: this.id,
        email: this.email,
        role: this.role,
        createdAt: this.createdAt
      };
    }
  }

  User.init({
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true
    },
    passwordHash: {
      type: DataTypes.STRING,
      allowNull: false
    },
    role: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'user'
    }
  }, {
    sequelize,
    modelName: 'User'
  });

  return User;
};
