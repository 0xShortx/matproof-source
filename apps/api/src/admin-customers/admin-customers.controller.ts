import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Req,
  HttpException,
  HttpStatus,
  Logger,
  UseGuards,
} from '@nestjs/common';
import { AdminCustomersService } from './admin-customers.service';
import { PlatformAdminGuard } from '../auth/platform-admin.guard';
import { UpdateCustomerDto, ToggleAccessDto, SetModuleDto, SetBudgetDto } from './dto/update-customer.dto';
import { InviteClientDto } from './dto/invite-client.dto';

@Controller({ path: 'admin/customers', version: '1' })
@UseGuards(PlatformAdminGuard)
export class AdminCustomersController {
  private readonly logger = new Logger(AdminCustomersController.name);

  constructor(private readonly adminCustomersService: AdminCustomersService) {}

  /**
   * List all customers (organizations)
   */
  @Get()
  async listCustomers() {
    return this.adminCustomersService.findAll();
  }

  /**
   * Get aggregated customer stats
   */
  @Get('stats')
  async getStats() {
    return this.adminCustomersService.getStats();
  }

  /**
   * Self-serve signup funnel (website email → integration), from DB rows only
   */
  @Get('funnel')
  async getSignupFunnel() {
    return this.adminCustomersService.getSignupFunnel();
  }

  /**
   * Create a new client organization and send invite email
   */
  @Post('invite')
  async inviteClient(
    @Body() body: InviteClientDto,
    @Req() request: { userId?: string },
  ) {
    if (!body.email || !body.companyName) {
      throw new HttpException(
        'email and companyName are required',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      return await this.adminCustomersService.inviteClient(body, request.userId!);
    } catch (error: any) {
      this.logger.error('Failed to invite client:', error);
      if (error?.code === 'P2002') {
        throw new HttpException(
          'An organization with this name or slug already exists',
          HttpStatus.CONFLICT,
        );
      }
      throw new HttpException(
        error?.message || 'Failed to invite client',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Update customer details
   */
  @Patch(':id')
  async updateCustomer(
    @Param('id') id: string,
    @Body() body: UpdateCustomerDto,
  ) {
    try {
      return await this.adminCustomersService.updateById(id, body);
    } catch (error) {
      this.logger.error(`Failed to update customer ${id}:`, error);
      throw new HttpException(
        `Customer ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
  }

  /**
   * Toggle customer access
   */
  @Patch(':id/access')
  async toggleAccess(
    @Param('id') id: string,
    @Body() body: ToggleAccessDto,
  ) {
    if (typeof body.hasAccess !== 'boolean') {
      throw new HttpException(
        'hasAccess must be a boolean',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      return await this.adminCustomersService.toggleAccess(id, body.hasAccess);
    } catch (error) {
      this.logger.error(`Failed to toggle access for customer ${id}:`, error);
      throw new HttpException(
        `Customer ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
  }

  /** Per-module entitlement state for the admin Modules panel. */
  @Get(':id/modules')
  async getModules(@Param('id') id: string) {
    return this.adminCustomersService.getCustomerModules(id);
  }

  /** Grant/revoke a module for a customer. */
  @Patch(':id/modules')
  async setModule(
    @Param('id') id: string,
    @Body() body: SetModuleDto,
    @Req() request: { userId?: string },
  ) {
    if (!request.userId) {
      throw new HttpException('Unauthenticated', HttpStatus.UNAUTHORIZED);
    }
    try {
      return await this.adminCustomersService.setCustomerModule(
        id,
        body.moduleKey,
        {
          enabled: body.enabled,
          source: body.source,
          expiresAt: body.expiresAt,
          note: body.note,
        },
        request.userId,
      );
    } catch (error) {
      this.logger.error(`Failed to set module for customer ${id}:`, error);
      throw new HttpException(
        error instanceof Error ? error.message : 'Failed to set module',
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  /** Sentinel monthly usage + budget cap for this org (runs this month, spend, cap). */
  @Get(':id/budget')
  async getBudget(@Param('id') id: string) {
    return this.adminCustomersService.getCustomerBudget(id);
  }

  /** Set the org's Sentinel monthly budget cap (the run limiter). */
  @Patch(':id/budget')
  async setBudget(@Param('id') id: string, @Body() body: SetBudgetDto) {
    return this.adminCustomersService.setCustomerBudget(id, body.capUsd);
  }
}
