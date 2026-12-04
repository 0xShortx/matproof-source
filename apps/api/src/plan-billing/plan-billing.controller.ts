import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Equals } from 'class-validator';
import { OrganizationId, UserId } from '../auth/auth-context.decorator';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { PlanBillingService } from './plan-billing.service';

class CheckoutDto {
  @IsIn(['starter', 'professional'])
  plan: 'starter' | 'professional';

  @IsIn(['monthly', 'yearly'])
  interval: 'monthly' | 'yearly';

  @IsString()
  successUrl: string;

  @IsString()
  cancelUrl: string;

  // Rule-based offer (plan §5.5). The server re-checks eligibility.
  @IsOptional()
  @IsIn(['trial_save'])
  offer?: 'trial_save';

  // "Pay what is fair": monthly amount in whole EUR. The server checks the range.
  @IsOptional()
  @IsInt()
  monthlyEur?: number;
}

class HandleSuccessDto {
  @IsString()
  sessionId: string;
}

class SetupCardDto {
  @IsString()
  successUrl: string;

  @IsString()
  cancelUrl: string;
}

class HandleSetupSuccessDto {
  @IsString()
  sessionId: string;
}

class PortalDto {
  @IsString()
  returnUrl: string;

  // When set to 'cancel', deep-link to the Stripe Customer Portal
  // cancellation step (subscription_cancel flow). Defaults to the generic
  // portal landing page.
  @IsOptional()
  @IsIn(['cancel'])
  flow?: 'cancel';
}

class RequestClosureDto {
  @IsString()
  returnUrl: string;

  // Belt-and-braces: client must echo the literal "close" string before we
  // schedule the deletion. UI gates this, but the API enforces it too.
  @Equals('close')
  confirmation: 'close';
}

@ApiTags('Plan Billing')
@Controller({ path: 'plan-billing', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
export class PlanBillingController {
  constructor(private readonly planBillingService: PlanBillingService) {}

  @Post('checkout')
  @RequirePermission('organization', 'update')
  @HttpCode(200)
  @ApiOperation({ summary: 'Create Stripe checkout session for plan upgrade' })
  @ApiResponse({ status: 200, description: 'Checkout URL returned' })
  async checkout(
    @OrganizationId() organizationId: string,
    @Body() body: CheckoutDto,
  ) {
    return this.planBillingService.createCheckoutSession(
      organizationId,
      body.plan,
      body.interval,
      body.successUrl,
      body.cancelUrl,
      body.offer,
      body.monthlyEur,
    );
  }

  @Get('offers')
  @RequirePermission('organization', 'read')
  @ApiOperation({ summary: 'Rule-based checkout offers this organization may see' })
  @ApiResponse({ status: 200, description: 'Offer flags returned' })
  async getOffers(@OrganizationId() organizationId: string) {
    const trialSave = await this.planBillingService.isTrialSaveEligible(organizationId);
    return { trialSave: trialSave.eligible };
  }

  @Post('handle-success')
  @RequirePermission('organization', 'update')
  @HttpCode(200)
  @ApiOperation({ summary: 'Handle successful Stripe checkout' })
  @ApiResponse({ status: 200, description: 'Plan activated' })
  async handleSuccess(
    @OrganizationId() organizationId: string,
    @Body() body: HandleSuccessDto,
  ) {
    const result = await this.planBillingService.handleCheckoutSuccess(
      organizationId,
      body.sessionId,
    );
    return { success: true, ...result };
  }

  @Post('portal')
  @RequirePermission('organization', 'update')
  @HttpCode(200)
  @ApiOperation({ summary: 'Create Stripe billing portal session' })
  @ApiResponse({ status: 200, description: 'Portal URL returned' })
  async portal(
    @OrganizationId() organizationId: string,
    @Body() body: PortalDto,
  ) {
    return this.planBillingService.createBillingPortal(
      organizationId,
      body.returnUrl,
      body.flow,
    );
  }

  @Get('status')
  @RequirePermission('organization', 'read')
  @ApiOperation({ summary: 'Get current plan status and usage' })
  @ApiResponse({ status: 200, description: 'Plan status returned' })
  async getStatus(@OrganizationId() organizationId: string) {
    return this.planBillingService.getPlanStatus(organizationId);
  }

  @Post('setup-card')
  @RequirePermission('organization', 'update')
  @HttpCode(200)
  @ApiOperation({ summary: 'Create Stripe setup checkout session to collect payment method' })
  @ApiResponse({ status: 200, description: 'Setup checkout URL returned' })
  async setupCard(
    @OrganizationId() organizationId: string,
    @Body() body: SetupCardDto,
  ) {
    return this.planBillingService.createSetupCheckout(
      organizationId,
      body.successUrl,
      body.cancelUrl,
    );
  }

  @Post('handle-setup-success')
  @RequirePermission('organization', 'update')
  @HttpCode(200)
  @ApiOperation({ summary: 'Handle successful Stripe setup checkout' })
  @ApiResponse({ status: 200, description: 'Payment method saved' })
  async handleSetupSuccess(
    @OrganizationId() organizationId: string,
    @Body() body: HandleSetupSuccessDto,
  ) {
    await this.planBillingService.handleSetupSuccess(organizationId, body.sessionId);
    return { success: true };
  }

  @Get('card-status')
  @RequirePermission('organization', 'read')
  @ApiOperation({ summary: 'Check if organization has a payment method on file' })
  @ApiResponse({ status: 200, description: 'Card status returned' })
  async getCardStatus(@OrganizationId() organizationId: string) {
    return this.planBillingService.getCardStatus(organizationId);
  }

  @Post('close/request')
  @RequirePermission('organization', 'delete')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Schedule a 30-day account closure and return a Stripe Customer Portal URL',
  })
  @ApiResponse({ status: 200, description: 'Closure scheduled, portal URL returned' })
  async requestClosure(
    @OrganizationId() organizationId: string,
    @UserId() userId: string,
    @Body() body: RequestClosureDto,
  ) {
    return this.planBillingService.requestAccountClosure(
      organizationId,
      userId,
      body.returnUrl,
    );
  }

  @Post('close/cancel')
  @RequirePermission('organization', 'delete')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel a scheduled account closure ("Keep my account")' })
  @ApiResponse({ status: 200, description: 'Closure cancelled' })
  async cancelClosure(
    @OrganizationId() organizationId: string,
    @UserId() userId: string,
  ) {
    return this.planBillingService.cancelAccountClosure(organizationId, userId);
  }

  @Get('close/status')
  @RequirePermission('organization', 'read')
  @ApiOperation({ summary: 'Get the closure schedule for the current organization' })
  @ApiResponse({ status: 200, description: 'Closure status returned' })
  async getClosureStatus(@OrganizationId() organizationId: string) {
    return this.planBillingService.getClosureStatus(organizationId);
  }
}
