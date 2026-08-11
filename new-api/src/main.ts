import { NestFactory } from '@nestjs/core';
import { UnprocessableEntityException, ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Matches legacy-api's validation error shape exactly
  // ({error: 'validation_error', fieldErrors: [{field, code}]}, 422) so
  // the two systems can be checked against the same contract tests.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: (errors) =>
        new UnprocessableEntityException({
          error: 'validation_error',
          fieldErrors: errors.map((e) => ({
            field: e.property,
            code: Object.keys(e.constraints ?? { invalid: true })[0],
          })),
        }),
    }),
  );

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
