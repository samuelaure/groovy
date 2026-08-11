import { api, SYSTEMS } from '../src/client';
import { assertMatchesSchema } from '../src/openapi';
import { normalizeIds } from '../src/compare';

// Callers pass the same `unique` token when seeding both systems for one
// test case, so the resulting Customer/Product bodies are identical
// (modulo ids) and normalizeIds-based comparisons are meaningful - using
// a per-system-embedded value here would make legacy's and new's bodies
// differ for reasons that have nothing to do with contract compliance.
async function seedCustomerAndProduct(
  system: 'legacy' | 'new',
  stock: number,
  unique: string,
) {
  const customer = await api.post(system, '/api/customers', {
    name: 'Ada Lovelace',
    email: `ada-${unique}@example.com`,
  });
  const product = await api.post(system, '/api/products', {
    name: 'Widget',
    sku: `WID-${unique}`,
    price: 9.99,
    stock,
  });
  return {
    customerId: (customer.data as { id: number }).id,
    productId: (product.data as { id: number }).id,
  };
}

describe('Order contract', () => {
  it('the full happy path: create an order and confirm it, decrementing stock - identically on both systems', async () => {
    const unique = `${Date.now()}-${Math.random()}`;
    const results = await Promise.all(
      SYSTEMS.map(async (system) => {
        const { customerId, productId } = await seedCustomerAndProduct(
          system,
          5,
          unique,
        );

        const created = await api.post(system, '/api/orders', {
          customerId,
          items: [{ productId, quantity: 3 }],
        });
        expect(created.status).toBe(201);
        assertMatchesSchema('Order', created.data);

        const confirmed = await api.post(
          system,
          `/api/orders/${(created.data as { id: number }).id}/confirm`,
        );
        expect(confirmed.status).toBe(200);
        assertMatchesSchema('Order', confirmed.data);

        const product = await api.get(system, `/api/products/${productId}`);
        return { created: created.data, confirmed: confirmed.data, product: product.data };
      }),
    );

    expect(normalizeIds(results[0].created)).toEqual(normalizeIds(results[1].created));
    expect(normalizeIds(results[0].confirmed)).toEqual(normalizeIds(results[1].confirmed));
    expect((results[0].product as { stock: number }).stock).toBe(2);
    expect((results[1].product as { stock: number }).stock).toBe(2);
  });

  it('confirming an order that exceeds stock returns 409 and leaves stock untouched, identically on both systems', async () => {
    const unique = `${Date.now()}-${Math.random()}`;
    const responses = await Promise.all(
      SYSTEMS.map(async (system) => {
        const { customerId, productId } = await seedCustomerAndProduct(
          system,
          2,
          unique,
        );
        const order = await api.post(system, '/api/orders', {
          customerId,
          items: [{ productId, quantity: 5 }],
        });
        const confirmResponse = await api.post(
          system,
          `/api/orders/${(order.data as { id: number }).id}/confirm`,
        );
        const product = await api.get(system, `/api/products/${productId}`);
        return { confirmResponse, stock: (product.data as { stock: number }).stock };
      }),
    );

    for (const { confirmResponse, stock } of responses) {
      expect(confirmResponse.status).toBe(409);
      assertMatchesSchema('ConflictError', confirmResponse.data);
      expect(stock).toBe(2);
    }
  });

  it('cancelling a PENDING order sets it to CANCELLED on both systems', async () => {
    for (const system of SYSTEMS) {
      const { customerId, productId } = await seedCustomerAndProduct(
        system,
        5,
        `${system}-${Date.now()}-${Math.random()}`,
      );
      const order = await api.post(system, '/api/orders', {
        customerId,
        items: [{ productId, quantity: 1 }],
      });

      const cancelled = await api.post(
        system,
        `/api/orders/${(order.data as { id: number }).id}/cancel`,
      );
      expect(cancelled.status).toBe(200);
      assertMatchesSchema('Order', cancelled.data);
      expect((cancelled.data as { status: string }).status).toBe('CANCELLED');
    }
  });

  it('rejects an order for a non-existent customer with 422, identically on both systems', async () => {
    const unique = `${Date.now()}-${Math.random()}`;
    const responses = await Promise.all(
      SYSTEMS.map(async (system) => {
        const { productId } = await seedCustomerAndProduct(system, 5, unique);
        return api.post(system, '/api/orders', {
          customerId: 999999999,
          items: [{ productId, quantity: 1 }],
        });
      }),
    );

    for (const response of responses) {
      expect(response.status).toBe(422);
      assertMatchesSchema('ValidationError', response.data);
      expect((response.data as { error: string }).error).toBe(
        'validation_error',
      );
    }
  });

  it('a missing order returns 404 with the same shape on both systems', async () => {
    const responses = await Promise.all(
      SYSTEMS.map((system) => api.get(system, '/api/orders/999999999')),
    );

    for (const response of responses) {
      expect(response.status).toBe(404);
      assertMatchesSchema('NotFoundError', response.data);
    }
  });
});
