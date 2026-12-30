const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test_secret_key_that_is_well_over_32_characters_long';
process.env.NODE_ENV = 'test';

const {
  validateRegisterInput,
  validateLoginInput,
  validateChangePasswordInput,
  validateProfileUpdateInput,
} = require('../validators/authValidators');
const { User } = require('../models/User');
const { signAuthToken, requireRole } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/validateObjectId');

test('validateRegisterInput accepts valid outgoing_dev registration', () => {
  const result = validateRegisterInput({
    name: 'Priya Sharma',
    email: 'PRIYA@Example.com ',
    password: 'StrongPassword1',
    role: 'outgoing_dev',
  });
  assert.equal(result.errors.length, 0);
  assert.equal(result.data.email, 'priya@example.com');
  assert.equal(result.data.role, 'outgoing_dev');
});

test('validateRegisterInput rejects weak password and invalid role', () => {
  const result = validateRegisterInput({
    name: 'A',
    email: 'not-an-email',
    password: 'weak',
    role: 'superadmin',
  });
  assert.ok(result.errors.length >= 4);
});

test('validateLoginInput validates email and password presence', () => {
  const bad = validateLoginInput({ email: 'bad', password: '' });
  assert.equal(bad.errors.length, 2);

  const ok = validateLoginInput({ email: 'user@parampara.dev', password: 'Password1' });
  assert.equal(ok.errors.length, 0);
});

test('validateChangePasswordInput rejects identical passwords', () => {
  const result = validateChangePasswordInput({
    currentPassword: 'Password1',
    newPassword: 'Password1',
  });
  assert.ok(result.errors.some((e) => e.message.includes('differ')));
});

test('validateProfileUpdateInput strips invalid skill entries', () => {
  const result = validateProfileUpdateInput({
    name: 'Rohan Kulkarni',
    skills: ['React.js', '  ', 123, 'MongoDB'],
    preferences: { emailNotifications: false, compactTables: true },
  });
  assert.equal(result.errors.length, 0);
  assert.deepEqual(result.data.skills, ['React.js', 'MongoDB']);
  assert.deepEqual(result.data.preferences, { emailNotifications: false, compactTables: true });
});

test('User.hashPassword and comparePassword securely verify passwords', async () => {
  const hash = await User.hashPassword('ParamparaPass1');
  assert.notEqual(hash, 'ParamparaPass1');
  const user = new User({
    name: 'Test User',
    email: 'test@parampara.dev',
    passwordHash: hash,
    role: 'incoming_dev',
  });
  assert.equal(await user.comparePassword('ParamparaPass1'), true);
  assert.equal(await user.comparePassword('WrongPassword1'), false);

  const safe = user.toSafeJSON();
  assert.equal(safe.passwordHash, undefined);
  assert.equal(safe.email, 'test@parampara.dev');
});

test('signAuthToken issues verifiable JWT with sub and role', () => {
  const fakeUser = { _id: '507f1f77bcf86cd799439011', role: 'admin' };
  const token = signAuthToken(fakeUser);
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  assert.equal(decoded.sub, fakeUser._id);
  assert.equal(decoded.role, 'admin');
});

test('requireRole blocks unauthorized roles with 403', () => {
  const middleware = requireRole('admin');
  let capturedErr = null;
  middleware({ user: { role: 'incoming_dev' } }, {}, (err) => {
    capturedErr = err;
  });
  assert.ok(capturedErr);
  assert.equal(capturedErr.statusCode, 403);
  assert.equal(capturedErr.code, 'FORBIDDEN');

  let allowedErr = null;
  middleware({ user: { role: 'admin' } }, {}, (err) => {
    allowedErr = err;
  });
  assert.equal(allowedErr, undefined);
});

test('validateObjectId rejects malformed ids with 400', () => {
  const middleware = validateObjectId('id');
  let errBad = null;
  middleware({ params: { id: 'not-a-valid-objectid' } }, {}, (e) => {
    errBad = e;
  });
  assert.ok(errBad);
  assert.equal(errBad.statusCode, 400);

  let errGood = null;
  middleware({ params: { id: '507f1f77bcf86cd799439011' } }, {}, (e) => {
    errGood = e;
  });
  assert.equal(errGood, undefined);
});
