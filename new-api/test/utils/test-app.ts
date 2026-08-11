import {
  INestApplication,
  ValidationPipe,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/prisma/prisma.service';

// Mirrors the ValidationPipe configuration in src/main.ts - e2e specs boot
// a real Nest application (not just a mocked module), the same pipe setup
// has to be applied by hand here since main.ts's bootstrap() never runs.
export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication();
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
  await app.init();
  return app;
}

export async function resetDatabase(prisma: PrismaService): Promise<void> {
  await prisma.$transaction([
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.product.deleteMany(),
    prisma.customer.deleteMany(),
  ]);
}
