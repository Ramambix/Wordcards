'use strict';

const bcrypt = require('bcrypt');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const [adminHash, studentHash] = await Promise.all([
      bcrypt.hash('Admin123!', 10),
      bcrypt.hash('Student123!', 10)
    ]);

    await queryInterface.bulkInsert('Users', [
      {
        email: 'admin@wordcards.local',
        passwordHash: adminHash,
        role: 'admin',
        createdAt: now,
        updatedAt: now
      },
      {
        email: 'student@wordcards.local',
        passwordHash: studentHash,
        role: 'user',
        createdAt: now,
        updatedAt: now
      }
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('Users', {
      email: ['admin@wordcards.local', 'student@wordcards.local']
    });
  }
};
