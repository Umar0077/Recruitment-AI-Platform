/** Full database-free QA gate. Never imports the destructive default global setup. */
module.exports = {
  ...require('./jest.auth.config'),
  testRegex: 'test/(auth|recordings|assessment|unit|usage|transcripts|performance)/.*\\.spec\\.ts$',
  testTimeout: 30000,
};
