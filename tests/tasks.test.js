const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

const emailA = `test_a_${Date.now()}@test.com`;
const emailB = `test_b_${Date.now()}@test.com`;
const password = 'password123';

async function registerAndLogin(email) {
  await request(app).post('/api/auth/register').send({ email, password, name: 'User' });
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.data.accessToken;
}

describe('Tasks API', () => {
  let tokenA;
  let tokenB;
  let projectId;
  let taskId;

  beforeAll(async () => {
    tokenA = await registerAndLogin(emailA);
    tokenB = await registerAndLogin(emailB);
  });

  afterAll(async () => {
    await prisma.task.deleteMany({ where: { creator: { email: { startsWith: 'test_' } } } });
    await prisma.project.deleteMany({ where: { owner: { email: { startsWith: 'test_' } } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: 'test_' } } });
    await prisma.$disconnect();
  });

  test('создание проекта', async () => {
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Проект A' });
    expect(res.status).toBe(201);
    projectId = res.body.data.id;
  });

  test('создание задачи в проекте', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Задача 1', projectId });
    expect(res.status).toBe(201);
    taskId = res.body.data.id;
  });

  test('фильтрация и пагинация задач', async () => {
    const res = await request(app)
      .get('/api/tasks?status=TODO&page=1&limit=10')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(res.status).toBe(200);
    expect(res.body.meta).toBeDefined();
  });

  test('проверка владельца: другой пользователь не может изменить задачу', async () => {
    const res = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ title: 'Взлом' });
    expect(res.status).toBe(403);
  });

  test('проверка владельца: другой пользователь не может удалить проект', async () => {
    const res = await request(app)
      .delete(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(res.status).toBe(403);
  });

  test('удаление задачи владельцем', async () => {
    const res = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(res.status).toBe(204);
  });
});