'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Cards', 'difficulty', {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: 'medium'
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('Cards', 'difficulty');
  }
};
