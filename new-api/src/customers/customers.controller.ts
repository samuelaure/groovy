import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';

@Controller('api/customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  index() {
    return this.customers.list();
  }

  @Get(':id')
  show(@Param('id', ParseIntPipe) id: number) {
    return this.customers.get(id);
  }

  @Post()
  @HttpCode(201)
  create(@Body() dto: CreateCustomerDto) {
    return this.customers.create(dto);
  }
}
