import { defineScenarios } from '@intent-driven-interface/testing';
import { componentDefinitions } from '../../components/idi/component-definitions';
import { PURCHASE_DETAILS_COMPONENT_ID } from '../../components/idi/purchase-details.component';
import { PURCHASE_MAP_COMPONENT_ID } from '../../components/idi/purchase-map.component';
import { SPENDING_COMPONENT_ID } from '../../components/idi/spending.component';
import {
  TRANSFER_COMPONENT_ID,
  transferComponent,
} from '../../components/idi/transfer.component';
import { CHECKING_ACCOUNT_ID, SAVINGS_ACCOUNT_ID } from '../../domain/bank';

/**
 * Named Future Bank inputs for the explorer and component tests.
 * @param knownPurchaseId A purchase from the bank seed the chat renders with, so "Known purchase" resolves.
 */
export function createDemoScenarios(knownPurchaseId: string) {
  return defineScenarios(componentDefinitions, {
    [SPENDING_COMPONENT_ID]: {
      'all-categories': {
        name: 'All categories this month',
        input: { category: null, month: 'thisMonth' },
      },
      'last-month-groceries': {
        name: 'Groceries last month',
        input: { category: 'groceries', month: 'lastMonth' },
      },
    },
    [PURCHASE_MAP_COMPONENT_ID]: {
      'all-categories': {
        name: 'All locations this month',
        input: { category: null, month: 'thisMonth' },
      },
      'last-month-groceries': {
        name: 'Grocery locations last month',
        input: { category: 'groceries', month: 'lastMonth' },
      },
    },
    [PURCHASE_DETAILS_COMPONENT_ID]: {
      known: {
        name: 'Known purchase',
        input: { purchaseId: knownPurchaseId },
      },
      missing: {
        name: 'Missing purchase',
        input: { purchaseId: 'purchase-not-found' },
      },
    },
    [TRANSFER_COMPONENT_ID]: {
      blank: {
        name: 'Blank transfer',
        input: transferComponent.schema.inputExamples[1],
      },
      prefilled: {
        name: 'Prefilled transfer',
        input: transferComponent.schema.inputExamples[0],
      },
      'insufficient-funds': {
        name: 'Insufficient funds',
        input: {
          fromAccountId: CHECKING_ACCOUNT_ID,
          toAccountId: SAVINGS_ACCOUNT_ID,
          amountCents: 300_000,
        },
      },
    },
  });
}
