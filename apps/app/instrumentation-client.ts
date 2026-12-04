import * as Sentry from '@sentry/nextjs';
import { initBotId } from 'botid/client/core';

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;

initBotId({
  protect: [
    { path: '/api/chat', method: 'POST' },
    { path: '/api/tasks-automations/chat', method: 'POST' },
    { path: '/api/tasks-automations/errors', method: 'POST' },
  ],
});
