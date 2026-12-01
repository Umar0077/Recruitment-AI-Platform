/** Speech gateway tests without database reset or global setup. */
module.exports = { ...require('./jest.auth.config'), testRegex: 'test/unit/stt\\.spec\\.ts$' };
