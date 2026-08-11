/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/specs/**/*.contract.spec.ts'],
  // Contract tests hit two real, shared HTTP services (legacy-api and
  // new-api) and assert on side effects (stock decrementing, etc.) -
  // running spec files in parallel would make them interfere with each
  // other's state. See jest --runInBand in package.json's test script.
  testTimeout: 15000,
};
