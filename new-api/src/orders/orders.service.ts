import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  Order,
  OrderItem,
  Product,
  Customer,
  OrderStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';

type OrderWithRelations = Order & {
  customer: Customer;
  items: (OrderItem & { product: Product })[];
};

export interface OrderResponse {
  id: number;
  status: OrderStatus;
  customer: { id: number; name: string; email: string };
  items: {
    id: number;
    productId: number;
    sku: string;
    quantity: number;
    unitPrice: number;
  }[];
}

export function toOrderResponse(order: OrderWithRelations): OrderResponse {
  return {
    id: order.id,
    status: order.status,
    customer: {
      id: order.customer.id,
      name: order.customer.name,
      email: order.customer.email,
    },
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.product.id,
      sku: item.product.sku,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
    })),
  };
}

const ORDER_INCLUDE = { customer: true, items: { include: { product: true } } };

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<OrderResponse[]> {
    const orders = await this.prisma.order.findMany({
      orderBy: { id: 'asc' },
      include: ORDER_INCLUDE,
    });
    return orders.map(toOrderResponse);
  }

  async get(id: number): Promise<OrderResponse> {
    const order = await this.findOrThrow(id);
    return toOrderResponse(order);
  }

  async create(dto: CreateOrderDto): Promise<OrderResponse> {
    const customer = await this.prisma.customer.findUnique({
      where: { id: dto.customerId },
    });
    if (!customer) {
      throw new UnprocessableEntityException({
        error: 'validation_error',
        message: `customerId ${dto.customerId} does not reference an existing customer`,
      });
    }

    const products = await this.prisma.product.findMany({
      where: { id: { in: dto.items.map((item) => item.productId) } },
    });
    const productsById = new Map(products.map((p) => [p.id, p]));
    for (const item of dto.items) {
      if (!productsById.has(item.productId)) {
        throw new UnprocessableEntityException({
          error: 'validation_error',
          message: `productId ${item.productId} does not reference an existing product`,
        });
      }
    }

    const order = await this.prisma.order.create({
      data: {
        customerId: dto.customerId,
        status: OrderStatus.PENDING,
        items: {
          create: dto.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: productsById.get(item.productId)!.price,
          })),
        },
      },
      include: ORDER_INCLUDE,
    });
    return toOrderResponse(order);
  }

  /**
   * Fails the whole order (no partial confirmation) if any line item
   * requests more than the product's available stock. On success, stock
   * is decremented for every item in the same transaction as the status
   * change - mirrors legacy-api's OrderService.confirmOrder() exactly,
   * since the two must behave identically for the contract tests.
   */
  async confirm(id: number): Promise<OrderResponse> {
    const order = await this.findOrThrow(id);

    for (const item of order.items) {
      if (item.quantity > item.product.stock) {
        throw new ConflictException({
          error: 'conflict',
          message: `Order ${id} cannot be confirmed: insufficient stock for product ${item.product.sku}`,
        });
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.quantity } },
        });
      }
      return tx.order.update({
        where: { id },
        data: { status: OrderStatus.CONFIRMED },
        include: ORDER_INCLUDE,
      });
    });
    return toOrderResponse(updated);
  }

  /**
   * A SHIPPED order has already left the warehouse, so cancelling it is a
   * fulfillment/returns decision, not something this API allows silently -
   * mirrors legacy-api's OrderService.cancelOrder().
   */
  async cancel(id: number): Promise<OrderResponse> {
    const order = await this.findOrThrow(id);

    if (order.status === OrderStatus.SHIPPED) {
      throw new ConflictException({
        error: 'conflict',
        message: `Order ${id} is already SHIPPED and cannot be cancelled`,
      });
    }

    const updated = await this.prisma.order.update({
      where: { id },
      data: { status: OrderStatus.CANCELLED },
      include: ORDER_INCLUDE,
    });
    return toOrderResponse(updated);
  }

  private async findOrThrow(id: number): Promise<OrderWithRelations> {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: ORDER_INCLUDE,
    });
    if (!order) {
      throw new NotFoundException({
        error: 'not_found',
        message: `Order ${id} not found`,
      });
    }
    return order;
  }
}
