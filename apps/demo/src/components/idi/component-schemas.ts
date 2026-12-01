import type { ComponentSchemas } from '@intent-driven-interface/backend/component-schemas';
import { compareCarriersSchema } from './compare-carriers.schema';
import { composeDelayNotificationSchema } from './compose-delay-notification.schema';
import { selectDeliverySlotSchema } from './select-delivery-slot.schema';
import { shipmentDetailsSchema } from './shipment-details.schema';
import { showShipmentsSchema } from './shipments.schema';
import { signOutSchema } from './sign-out.schema';
import { updateShipmentSchema } from './update-shipment.schema';

export const componentSchemas = {
  showShipments: showShipmentsSchema,
  shipmentDetails: shipmentDetailsSchema,
  updateShipment: updateShipmentSchema,
  signOut: signOutSchema,
  selectDeliverySlot: selectDeliverySlotSchema,
  compareCarriers: compareCarriersSchema,
  composeDelayNotification: composeDelayNotificationSchema,
} satisfies ComponentSchemas;
