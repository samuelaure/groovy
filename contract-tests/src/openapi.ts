import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';
import Ajv, { ValidateFunction } from 'ajv';
import addFormats from 'ajv-formats';

interface OpenApiDocument {
  components: {
    schemas: Record<string, unknown>;
  };
}

const OPENAPI_PATH = path.resolve(__dirname, '../../docs/openapi.yaml');

function loadOpenApiDocument(): OpenApiDocument {
  const raw = fs.readFileSync(OPENAPI_PATH, 'utf8');
  return yaml.load(raw) as OpenApiDocument;
}

const document = loadOpenApiDocument();

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);

// Every named schema is registered under the exact $ref string used
// elsewhere in the document, so Ajv resolves `{ $ref: '#/components/schemas/X' }`
// pointers between schemas (e.g. Order embedding Customer) automatically.
for (const [name, schema] of Object.entries(document.components.schemas)) {
  ajv.addSchema(schema as object, `#/components/schemas/${name}`);
}

const validators = new Map<string, ValidateFunction>();

/**
 * Asserts that `data` conforms to the named schema in docs/openapi.yaml
 * (e.g. 'Customer', 'ValidationError'). Throws with Ajv's detailed error
 * list on failure, so a contract violation fails loud and specific rather
 * than as a generic assertion mismatch.
 */
export function assertMatchesSchema(schemaName: string, data: unknown): void {
  let validate = validators.get(schemaName);
  if (!validate) {
    const resolved = ajv.getSchema(`#/components/schemas/${schemaName}`);
    if (!resolved) {
      throw new Error(
        `No schema named '${schemaName}' in docs/openapi.yaml components.schemas`,
      );
    }
    validate = resolved;
    validators.set(schemaName, validate);
  }

  const valid = validate(data);
  if (!valid) {
    throw new Error(
      `Response does not match schema '${schemaName}':\n` +
        JSON.stringify(validate.errors, null, 2) +
        `\n\nReceived:\n${JSON.stringify(data, null, 2)}`,
    );
  }
}
