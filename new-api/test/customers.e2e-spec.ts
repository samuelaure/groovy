import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, resetDatabase } from './utils/test-app';

describe('Customers (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates and then fetches a customer', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/customers')
      .send({ name: 'Ada Lovelace', email: 'ada@example.com' })
      .expect(201);

    expect(created.body).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
    });
    expect(created.body.id).toBeDefined();

    await request(app.getHttpServer())
      .get(`/api/customers/${created.body.id}`)
      .expect(200)
      .expect(created.body);
  });

  it('lists all customers', async () => {
    await request(app.getHttpServer())
      .post('/api/customers')
      .send({ name: 'Ada Lovelace', email: 'ada@example.com' })
      .expect(201);

    const list = await request(app.getHttpServer())
      .get('/api/customers')
      .expect(200);

    expect(list.body).toHaveLength(1);
  });

  it('rejects an invalid email with 422', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/customers')
      .send({ name: 'Bad', email: 'not-an-email' })
      .expect(422);

    expect(response.body.error).toBe('validation_error');
  });

  it('rejects a duplicate email with 422', async () => {
    await request(app.getHttpServer())
      .post('/api/customers')
      .send({ name: 'Ada Lovelace', email: 'ada@example.com' })
      .expect(201);

    const response = await request(app.getHttpServer())
      .post('/api/customers')
      .send({ name: 'Someone Else', email: 'ada@example.com' })
      .expect(422);

    expect(response.body.error).toBe('validation_error');
  });

  it('returns 404 for a missing customer', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/customers/999999')
      .expect(404);

    expect(response.body.error).toBe('not_found');
  });
});
