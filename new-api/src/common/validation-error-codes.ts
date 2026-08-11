import { ValidationError } from '@nestjs/common';

// legacy-api's field-error codes come straight from Grails/GORM's own
// constraint names (e.g. `blank: false` failing reports as 'nullable',
// not 'blank' - see legacy-api's domain constraints). class-validator's
// constraint keys are named differently by default; this maps the ones
// this project's DTOs actually use so the two systems' 422 bodies match
// exactly, which is what the Phase 3 contract tests check.
const CONSTRAINT_TO_LEGACY_CODE: Record<string, string> = {
  isNotEmpty: 'nullable',
  isEmail: 'email.invalid',
  min: 'min.notmet',
};

export interface FieldError {
  field: string;
  code: string;
}

export function toFieldErrors(errors: ValidationError[]): FieldError[] {
  return errors.map((error) => {
    const constraintKeys = Object.keys(error.constraints ?? {});
    const mapped = constraintKeys
      .map((key) => CONSTRAINT_TO_LEGACY_CODE[key])
      .find((code) => code !== undefined);
    return { field: error.property, code: mapped ?? constraintKeys[0] ?? 'invalid' };
  });
}
