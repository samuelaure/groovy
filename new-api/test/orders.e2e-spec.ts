import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, resetDatabase } from './utils/test-app';

describe('Orders (e2e)', () => {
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

  async function seedCustomerAndProduct(stock = 5) {
    const customer = await request(app.getHttpServer())
      .post('/api/customers')
      .send({ name: 'Ada Lovelace', email: 'ada@example.com' });
    const product = await request(app.getHttpServer())
      .post('/api/products')
      .send({ name: 'Widget', sku: 'WID-1', price: 9.99, stock });
    return { customer: customer.body, product: product.body };
  }

  it('the full happy path: create an order and confirm it, decrementing stock', async () => {
    const { customer, product } = await seedCustomerAndProduct(5);

    const order = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        customerId: customer.id,
        items: [{ productId: product.id, quantity: 3 }],
      })
      .expect(201);

    expect(order.body.status).toBe('PENDING');
    expect(order.body.items[0]).toMatchObject({
      productId: product.id,
      sku: 'WID-1',
      quantity: 3,
      unitPrice: 9.99,
    });

    const confirmed = await request(app.getHttpServer())
      .post(`/api/orders/${order.body.id}/confirm`)
      .expect(200);
    expect(confirmed.body.status).toBe('CONFIRMED');

    const refetched = await request(app.getHttpServer()).get(
      `/api/products/${product.id}`,
    );
    expect(refetched.body.stock).toBe(2);
  });

  it('confirming an order that exceeds stock returns 409 and leaves stock untouched', async () => {
    const { customer, product } = await seedCustomerAndProduct(2);

    const order = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        customerId: customer.id,
        items: [{ productId: product.id, quantity: 5 }],
      });

    const response = await request(app.getHttpServer())
      .post(`/api/orders/${order.body.id}/confirm`)
      .expect(409);
    expect(response.body.error).toBe('conflict');

    const refetched = await request(app.getHttpServer()).get(
      `/api/products/${product.id}`,
    );
    expect(refetched.body.stock).toBe(2);
  });

  it('cancelling a PENDING order sets it to CANCELLED', async () => {
    const { customer, product } = await seedCustomerAndProduct(5);
    const order = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        customerId: customer.id,
        items: [{ productId: product.id, quantity: 1 }],
      });

    const cancelled = await request(app.getHttpServer())
      .post(`/api/orders/${order.body.id}/cancel`)
      .expect(200);
    expect(cancelled.body.status).toBe('CANCELLED');
  });

  it('cancelling a SHIPPED order returns 409', async () => {
    const { customer, product } = await seedCustomerAndProduct(5);
    const order = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        customerId: customer.id,
        items: [{ productId: product.id, quantity: 1 }],
      });
    await request(app.getHttpServer()).post(
      `/api/orders/${order.body.id}/confirm`,
    );

    // Force-mark SHIPPED directly at the data level, the way fulfillment
    // would in a real system - there's no API for it, on purpose.
    await prisma.order.update({
      where: { id: order.body.id },
      data: { status: 'SHIPPED' },
    });

    const response = await request(app.getHttpServer())
      .post(`/api/orders/${order.body.id}/cancel`)
      .expect(409);
    expect(response.body.error).toBe('conflict');
  });

  it('rejects an order for a non-existent customer with 422', async () => {
    const { product } = await seedCustomerAndProduct(5);

    const response = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        customerId: 999999,
        items: [{ productId: product.id, quantity: 1 }],
      })
      .expect(422);
    expect(response.body.error).toBe('validation_error');
  });

  it('returns 404 for a missing order', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/orders/999999')
      .expect(404);
    expect(response.body.error).toBe('not_found');
  });
});
