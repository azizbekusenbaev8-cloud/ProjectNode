const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

const unique = () => `test_${Date.now()}_${Math.random().toString(36).slice(2)}@test.com`;

describe('Auth API', () => {
  const email = unique();
  const password = 'password123';

  beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'test_' } } });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  test('регистрация', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email,
      password,
      name: 'Test User',
    });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe(email);
  });

  test('дубликат email', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email,
      password,
      name: 'Test User',
    });
    expect(res.status).toBe(409);
  });

  test('невалидный email', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'bad',
      password,
      name: 'Test',
    });
    expect(res.status).toBe(400);
  });

  test('логин и получение токенов', async () => {
    const res = await request(app).post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.refreshToken).toBeDefined();
  });

  test('неверный пароль', async () => {
    const res = await request(app).post('/api/auth/login').send({ email, password: 'wrong123' });
    expect(res.status).toBe(401);
  });

  test('refresh токена', async () => {
    const login = await request(app).post('/api/auth/login').send({ email, password });
    const refresh = await request(app).post('/api/auth/refresh').send({
      refreshToken: login.body.data.refreshToken,
    });
    expect(refresh.status).toBe(200);
    expect(refresh.body.data.accessToken).toBeDefined();
  });
});