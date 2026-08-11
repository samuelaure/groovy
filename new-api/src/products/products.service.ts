import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, Product } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

export interface ProductResponse {
  id: number;
  name: string;
  sku: string;
  price: number;
  stock: number;
}

export function toProductResponse(product: Product): ProductResponse {
  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    price: Number(product.price),
    stock: product.stock,
  };
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<ProductResponse[]> {
    const products = await this.prisma.product.findMany({
      orderBy: { id: 'asc' },
    });
    return products.map(toProductResponse);
  }

  async get(id: number): Promise<ProductResponse> {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundException({
        error: 'not_found',
        message: `Product ${id} not found`,
      });
    }
    return toProductResponse(product);
  }

  async create(dto: CreateProductDto): Promise<ProductResponse> {
    try {
      const product = await this.prisma.product.create({ data: dto });
      return toProductResponse(product);
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new UnprocessableEntityException({
          error: 'validation_error',
          fieldErrors: [{ field: 'sku', code: 'unique' }],
        });
      }
      throw e;
    }
  }

  async update(id: number, dto: UpdateProductDto): Promise<ProductResponse> {
    await this.get(id); // 404 if missing, same shape as legacy
    try {
      const product = await this.prisma.product.update({
        where: { id },
        data: dto,
      });
      return toProductResponse(product);
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new UnprocessableEntityException({
          error: 'validation_error',
          fieldErrors: [{ field: 'sku', code: 'unique' }],
        });
      }
      throw e;
    }
  }

  async delete(id: number): Promise<void> {
    await this.get(id); // 404 if missing
    try {
      await this.prisma.product.delete({ where: { id } });
    } catch (e) {
      // A product still referenced by an order item is part of order
      // history and should not silently disappear from it - same rule
      // as legacy-api's ProductService.delete().
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2003'
      ) {
        throw new ConflictException({
          error: 'conflict',
          message: `Product ${id} has existing orders and cannot be deleted`,
        });
      }
      throw e;
    }
  }
}
