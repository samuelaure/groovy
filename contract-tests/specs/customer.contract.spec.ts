import { api, SYSTEMS } from '../src/client';
import { assertMatchesSchema } from '../src/openapi';
import { normalizeIds } from '../src/compare';

describe('Customer contract', () => {
  it('creating a valid customer returns 201 and a Customer body, identically on both systems', async () => {
    const email = `ada-${Date.now()}@example.com`;
    const responses = await Promise.all(
      SYSTEMS.map((system) =>
        api.post(system, '/api/customers', { name: 'Ada Lovelace', email }),
      ),
    );

    for (const response of responses) {
      expect(response.status).toBe(201);
      assertMatchesSchema('Customer', response.data);
    }
    expect(normalizeIds(responses[0].data)).toEqual(
      normalizeIds(responses[1].data),
    );
  });

  it('fetching a created customer by id returns the same shape it was created with', async () => {
    for (const system of SYSTEMS) {
      const email = `grace-${system}-${Date.now()}@example.com`;
      const created = await api.post(system, '/api/customers', {
        name: 'Grace Hopper',
        email,
      });

      const fetched = await api.get(
        system,
        `/api/customers/${(created.data as { id: number }).id}`,
      );
      expect(fetched.status).toBe(200);
      assertMatchesSchema('Customer', fetched.data);
      expect(fetched.data).toEqual(created.data);
    }
  });

  it('listing customers returns an array of Customer', async () => {
    for (const system of SYSTEMS) {
      const response = await api.get(system, '/api/customers');
      expect(response.status).toBe(200);
      assertMatchesSchema('Customer', (response.data as unknown[])[0]);
    }
  });

  it('an invalid email is rejected with 422 and the same fieldErrors code on both systems', async () => {
    const responses = await Promise.all(
      SYSTEMS.map((system) =>
        api.post(system, '/api/customers', {
          name: 'Bad Email',
          email: 'not-an-email',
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

  it('a blank name is rejected with 422 and the same fieldErrors code on both systems', async () => {
    const responses = await Promise.all(
      SYSTEMS.map((system) =>
        api.post(system, '/api/customers', {
          name: '',
          email: `blank-name-${Date.now()}@example.com`,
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

  it('a duplicate email is rejected with 422 and the same fieldErrors code on both systems', async () => {
    for (const system of SYSTEMS) {
      const email = `dup-${system}-${Date.now()}@example.com`;
      await api.post(system, '/api/customers', { name: 'First', email });

      const response = await api.post(system, '/api/customers', {
        name: 'Second',
        email,
      });
      expect(response.status).toBe(422);
      assertMatchesSchema('ValidationError', response.data);
      expect(response.data).toEqual({
        error: 'validation_error',
        fieldErrors: [{ field: 'email', code: 'unique' }],
      });
    }
  });

  it('a missing customer returns 404 with the same shape on both systems', async () => {
    const responses = await Promise.all(
      SYSTEMS.map((system) => api.get(system, '/api/customers/999999999')),
    );

    for (const response of responses) {
      expect(response.status).toBe(404);
      assertMatchesSchema('NotFoundError', response.data);
      expect((response.data as { error: string }).error).toBe('not_found');
    }
  });
});
