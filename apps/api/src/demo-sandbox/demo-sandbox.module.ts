import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { DemoSandboxController } from './demo-sandbox.controller';
import { DemoSandboxInterceptor } from './demo-sandbox.interceptor';
import { DemoSandboxService } from './demo-sandbox.service';

@Module({
  controllers: [DemoSandboxController],
  providers: [
    DemoSandboxService,
    // Global: blocks billing / invites / real integrations / exports and caps
    // AI for every request whose resolved organization is a demo sandbox.
    { provide: APP_INTERCEPTOR, useClass: DemoSandboxInterceptor },
  ],
})
export class DemoSandboxModule {}
