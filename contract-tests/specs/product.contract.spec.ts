import { api, SYSTEMS } from '../src/client';
import { assertMatchesSchema } from '../src/openapi';
import { normalizeIds } from '../src/compare';

describe('Product contract', () => {
  it('creating a valid product returns 201 and a Product body, identically on both systems', async () => {
    const sku = `WID-${Date.now()}`;
    const responses = await Promise.all(
      SYSTEMS.map((system) =>
        api.post(system, '/api/products', {
          name: 'Widget',
          sku,
          price: 9.99,
          stock: 5,
        }),
      ),
    );

    for (const response of responses) {
      expect(response.status).toBe(201);
      assertMatchesSchema('Product', response.data);
    }
    expect(normalizeIds(responses[0].data)).toEqual(
      normalizeIds(responses[1].data),
    );
  });

  it('updating a product returns the updated Product, identically on both systems', async () => {
    for (const system of SYSTEMS) {
      const created = await api.post(system, '/api/products', {
        name: 'Gadget',
        sku: `GAD-${system}-${Date.now()}`,
        price: 4.5,
        stock: 5,
      });

      const updated = await api.put(
        system,
        `/api/products/${(created.data as { id: number }).id}`,
        { stock: 10 },
      );
      expect(updated.status).toBe(200);
      assertMatchesSchema('Product', updated.data);
      expect((updated.data as { stock: number }).stock).toBe(10);
    }
  });

  it('deleting a product with no orders returns 204 on both systems', async () => {
    for (const system of SYSTEMS) {
      const created = await api.post(system, '/api/products', {
        name: 'Doohickey',
        sku: `DOO-${system}-${Date.now()}`,
        price: 2.5,
        stock: 10,
      });

      const deleted = await api.delete(
        system,
        `/api/products/${(created.data as { id: number }).id}`,
      );
      expect(deleted.status).toBe(204);
    }
  });

  it('deleting a product referenced by an order returns 409, identically on both systems', async () => {
    const responses = await Promise.all(
      SYSTEMS.map(async (system) => {
        const customer = await api.post(system, '/api/customers', {
          name: 'Order Blocker',
          email: `blocker-${system}-${Date.now()}@example.com`,
        });
        const product = await api.post(system, '/api/products', {
          name: 'Thingamajig',
          sku: `THI-${system}-${Date.now()}`,
          price: 3,
          stock: 10,
        });
        await api.post(system, '/api/orders', {
          customerId: (customer.data as { id: number }).id,
          items: [{ productId: (product.data as { id: number }).id, quantity: 1 }],
        });

        return api.delete(
          system,
          `/api/products/${(product.data as { id: number }).id}`,
        );
      }),
    );

    for (const response of responses) {
      expect(response.status).toBe(409);
      assertMatchesSchema('ConflictError', response.data);
      expect((response.data as { error: string }).error).toBe('conflict');
    }
  });

  it('a duplicate sku is rejected with 422 and the same fieldErrors code on both systems', async () => {
    for (const system of SYSTEMS) {
      const sku = `DUP-${system}-${Date.now()}`;
      await api.post(system, '/api/products', {
        name: 'First',
        sku,
        price: 1,
        stock: 1,
      });

      const response = await api.post(system, '/api/products', {
        name: 'Second',
        sku,
        price: 2,
        stock: 2,
      });
      expect(response.status).toBe(422);
      assertMatchesSchema('ValidationError', response.data);
      expect(response.data).toEqual({
        error: 'validation_error',
        fieldErrors: [{ field: 'sku', code: 'unique' }],
      });
    }
  });

  it('negative stock is rejected with 422 and the same fieldErrors code on both systems', async () => {
    const responses = await Promise.all(
      SYSTEMS.map((system) =>
        api.post(system, '/api/products', {
          name: 'Bad Stock',
          sku: `BAD-${system}-${Date.now()}`,
          price: 1,
          stock: -5,
        }),
      ),
    );

    for (const response of responses) {
      expect(response.status).toBe(422);
      assertMatchesSchema('ValidationError', response.data);
    }
    expect(normalizeIds(responses[0].data)).toEqual(
      normalizeIds(responses[1].data),
    );
  });

  it('a missing product returns 404 with the same shape on both systems', async () => {
    const responses = await Promise.all(
      SYSTEMS.map((system) => api.get(system, '/api/products/999999999')),
    );

    for (const response of responses) {
      expect(response.status).toBe(404);
      assertMatchesSchema('NotFoundError', response.data);
    }
  });
});
