import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, resetDatabase } from './utils/test-app';

describe('Products (e2e)', () => {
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

  it('creates, updates and fetches a product', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/products')
      .send({ name: 'Widget', sku: 'WID-1', price: 9.99, stock: 5 })
      .expect(201);

    expect(created.body).toMatchObject({
      name: 'Widget',
      sku: 'WID-1',
      price: 9.99,
      stock: 5,
    });

    const updated = await request(app.getHttpServer())
      .put(`/api/products/${created.body.id}`)
      .send({ stock: 10 })
      .expect(200);

    expect(updated.body.stock).toBe(10);
  });

  it('rejects a duplicate sku with 422', async () => {
    await request(app.getHttpServer())
      .post('/api/products')
      .send({ name: 'Widget', sku: 'WID-1', price: 9.99, stock: 5 })
      .expect(201);

    const response = await request(app.getHttpServer())
      .post('/api/products')
      .send({ name: 'Other widget', sku: 'WID-1', price: 5, stock: 1 })
      .expect(422);

    expect(response.body.error).toBe('validation_error');
  });

  it('deletes a product with no orders', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/products')
      .send({ name: 'Doohickey', sku: 'DOO-1', price: 2.5, stock: 10 })
      .expect(201);

    await request(app.getHttpServer())
      .delete(`/api/products/${created.body.id}`)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/api/products/${created.body.id}`)
      .expect(404);
  });

  it('refuses to delete a product referenced by an order with 409', async () => {
    const customer = await request(app.getHttpServer())
      .post('/api/customers')
      .send({ name: 'Grace Hopper', email: 'grace@example.com' });
    const product = await request(app.getHttpServer())
      .post('/api/products')
      .send({ name: 'Gadget', sku: 'GAD-1', price: 4.5, stock: 2 });
    await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        customerId: customer.body.id,
        items: [{ productId: product.body.id, quantity: 1 }],
      });

    const response = await request(app.getHttpServer())
      .delete(`/api/products/${product.body.id}`)
      .expect(409);

    expect(response.body.error).toBe('conflict');
  });
});
