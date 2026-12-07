#!/usr/bin/env node

const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });

const { createAdminClient } = require('../shopify-integration');

const mode = (process.env.SHOPIFY_LIST_MODE || 'contracts').toLowerCase();

async function listCustomersFromSearch(client) {
  const query = process.env.SHOPIFY_CUSTOMER_QUERY || 'product_subscriber_status:subscribed';
  const customers = await client.listCustomersFromSearch(query);

  if (!customers.length) {
    console.log(`No customers found for query: ${query}`);
    return;
  }

  console.table(
    customers.map((customer) => ({
      id: customer.id,
      email: customer.email,
      first_name: customer.first_name,
      last_name: customer.last_name,
      state: customer.state,
      tags: customer.tags,
    }))
  );
}

async function listSubscriptionContracts(client) {
  const allContracts = await client.listSubscriptionContracts();

  if (!allContracts.length) {
    console.log('No active subscription contracts found.');
    return;
  }

  console.table(
    allContracts.map((contract) => ({
      contract_id: contract.id,
      status: contract.status,
      next_billing_date: contract.nextBillingDate,
      customer_id: contract.customer?.id || '',
      customer_email: contract.customer?.email || '',
      customer_name: `${contract.customer?.firstName || ''} ${contract.customer?.lastName || ''}`.trim(),
    }))
  );
}

async function main() {
  const client = createAdminClient();

  if (mode === 'customers') {
    await listCustomersFromSearch(client);
    return;
  }

  await listSubscriptionContracts(client);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exitCode = 1;
});
