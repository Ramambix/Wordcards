'use strict';

require('dotenv').config({ quiet: true });

const common = {
  dialect: 'postgres',
  logging: false
};

const production = {
  use_env_variable: 'DATABASE_URL',
  ...common
};

if (process.env.DATABASE_SSL !== 'false') {
  production.dialectOptions = {
    ssl: {
      require: true,
      rejectUnauthorized: false
    }
  };
}

module.exports = {
  development: {
    use_env_variable: 'DATABASE_URL',
    ...common
  },
  test: {
    use_env_variable: 'DATABASE_URL',
    ...common
  },
  production
};
