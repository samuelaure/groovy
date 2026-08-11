import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, Customer } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCustomerDto } from './dto/create-customer.dto';

export interface CustomerResponse {
  id: number;
  name: string;
  email: string;
}

export function toCustomerResponse(customer: Customer): CustomerResponse {
  return { id: customer.id, name: customer.name, email: customer.email };
}

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<CustomerResponse[]> {
    const customers = await this.prisma.customer.findMany({
      orderBy: { id: 'asc' },
    });
    return customers.map(toCustomerResponse);
  }

  async get(id: number): Promise<CustomerResponse> {
    const customer = await this.prisma.customer.findUnique({ where: { id } });
    if (!customer) {
      throw new NotFoundException({
        error: 'not_found',
        message: `Customer ${id} not found`,
      });
    }
    return toCustomerResponse(customer);
  }

  async create(dto: CreateCustomerDto): Promise<CustomerResponse> {
    try {
      const customer = await this.prisma.customer.create({ data: dto });
      return toCustomerResponse(customer);
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new UnprocessableEntityException({
          error: 'validation_error',
          fieldErrors: [{ field: 'email', code: 'unique' }],
        });
      }
      throw e;
    }
  }
}
