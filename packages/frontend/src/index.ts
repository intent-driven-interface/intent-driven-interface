export { type IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
export { z as schema } from 'zod';

export { defineInitialMessages } from './chat/define-initial-messages.js';

export {
  defineComponentGraphic,
  type CloseComponentOptions,
  type ComponentGraphicFor,
  type ComponentGraphicsFor,
  type ComponentClosedProps,
  type ComponentInputOf,
  type ComponentOutputOf,
  type ComponentOpenProps,
  type ComponentStateUpdate,
  type OpenComponent,
  type OpenComponentOptions,
} from './component-map/define-component-graphic.js';
export {
  type ComponentRenderUIPart,
  type IDIRenderMessage,
  type TextUIPart,
} from './rendering/idi-render-message.js';
export { type IDIBackend } from './transport/idi-backend.js';
export { useIDI } from './use-idi.js';
