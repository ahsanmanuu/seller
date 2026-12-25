import crypto from 'crypto';

export type AggregatorEnvironment = 'SANDBOX' | 'PRODUCTION';
export type AggregatorAuthType =
  | 'API_KEY'
  | 'BEARER_TOKEN'
  | 'EMAIL_PASSWORD_JWT'
  | 'KEY_SECRET'
  | 'APP_ID_TOKEN'
  | 'CLIENT_ID_SECRET'
  | 'MULTI_KEY';

export interface AggregatorCredentialField {
  key: string;
  label: string;
  type: 'text' | 'password' | 'email' | 'url';
  required: boolean;
  placeholder: string;
  envKeys?: string[];
  helper?: string;
}

export interface AggregatorProviderSpec {
  id: string;
  name: string;
  shortCode: string;
  category: 'AGGREGATOR' | 'COURIER' | 'HYPERLOCAL' | 'INTERNATIONAL';
  protocol: 'HYBRID_MCP_API' | 'REST_API' | 'MCP_SERVER';
  avgSlaDays: number;
  rtoRatePercent: number;
  baseRateInr: number;
  serviceablePincodesLabel: string;
  sandboxBaseUrl: string;
  productionBaseUrl: string;
  homeUrl: string;
  signupUrl: string;
  docsUrl: string;
  authType: AggregatorAuthType;
  requiredFields: AggregatorCredentialField[];
  highlights?: string;
}

const LOGISTICS_ENC_SECRET =
  process.env.LOGISTICS_CREDENTIALS_SECRET ||
  process.env.PAYMENT_GATEWAYS_SECRET ||
  process.env.SELLER_AUTH_SECRET ||
  'sellerhub_logistics_aes_gcm_key_2026';

function getEncKey(): Buffer {
  return crypto.createHash('sha256').update(LOGISTICS_ENC_SECRET).digest();
}

export function encryptLogisticsSecret(plain?: string): string | undefined {
  const clean = String(plain || '').trim();
  if (!clean) return undefined;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncKey(), iv);
  const enc = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`;
}

export function decryptLogisticsSecret(payload?: string): string | undefined {
  const raw = String(payload || '').trim();
  if (!raw || !raw.startsWith('v1:')) return undefined;
  try {
    const [, ivB64, tagB64, encB64] = raw.split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncKey(), Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    const out = Buffer.concat([decipher.update(Buffer.from(encB64, 'base64')), decipher.final()]);
    return out.toString('utf8');
  } catch {
    return undefined;
  }
}

export function maskLogisticsValue(val?: string): string | undefined {
  const clean = String(val || '').trim();
  if (!clean) return undefined;
  if (clean.length <= 6) return '••••••';
  return `${clean.slice(0, 3)}${'•'.repeat(Math.min(10, clean.length - 6))}${clean.slice(-3)}`;
}

/**
 * Researched specifications for all 22 Indian & global shipping aggregators/APIs
 * (includes TopEdgeAI + eShipz 2026 guides: eShipz, ClickPost, Shipmozo, Shyplite,
 * RapidShyp, Shipyaari, Vamaship, BigShip + all 14 existing partners).
 */
export const AGGREGATOR_SPECS: Record<string, AggregatorProviderSpec> = {
  shiprocket: {
    id: 'shiprocket',
    name: 'Shiprocket Express',
    shortCode: 'SR',
    category: 'AGGREGATOR',
    protocol: 'HYBRID_MCP_API',
    avgSlaDays: 1.9,
    rtoRatePercent: 6.2,
    baseRateInr: 49,
    serviceablePincodesLabel: '29,000+ PINs',
    sandboxBaseUrl: 'https://apiv2.shiprocket.in/v1/external',
    productionBaseUrl: 'https://apiv2.shiprocket.in/v1/external',
    homeUrl: 'https://www.shiprocket.in/',
    signupUrl: 'https://app.shiprocket.in/register',
    docsUrl: 'https://apidocs.shiprocket.in/',
    authType: 'EMAIL_PASSWORD_JWT',
    highlights: 'JWT auth via API user email + password; supports auto-AWB & courier priority.',
    requiredFields: [
      { key: 'accountEmail', label: 'API User Email', type: 'email', required: true, placeholder: 'api-user@store.in', envKeys: ['SHIPROCKET_EMAIL'] },
      { key: 'apiSecret', label: 'API User Password', type: 'password', required: true, placeholder: 'Shiprocket API password', envKeys: ['SHIPROCKET_PASSWORD'] },
      { key: 'pickupLocation', label: 'Pickup Location Name', type: 'text', required: false, placeholder: 'Primary', envKeys: ['SHIPROCKET_PICKUP_LOCATION'] },
    ],
  },
  delhivery: {
    id: 'delhivery',
    name: 'Delhivery One',
    shortCode: 'DEL',
    category: 'COURIER',
    protocol: 'HYBRID_MCP_API',
    avgSlaDays: 2.1,
    rtoRatePercent: 6.8,
    baseRateInr: 52,
    serviceablePincodesLabel: '18,700+ PINs',
    sandboxBaseUrl: 'https://staging-express.delhivery.com/api',
    productionBaseUrl: 'https://track.delhivery.com/api',
    homeUrl: 'https://www.delhivery.com/',
    signupUrl: 'https://one.delhivery.com/',
    docsUrl: 'https://one.delhivery.com/developer-portal/',
    authType: 'API_KEY',
    requiredFields: [
      { key: 'apiKey', label: 'API Token', type: 'password', required: true, placeholder: 'Delhivery API Token', envKeys: ['DELHIVERY_API_TOKEN', 'DELHIVERY_API_KEY'] },
      { key: 'clientName', label: 'Registered Client Name', type: 'text', required: false, placeholder: 'CLIENT-SURFACE', envKeys: ['DELHIVERY_CLIENT_NAME'] },
    ],
  },
  eshipz: {
    id: 'eshipz',
    name: 'eShipz Multi-Carrier API',
    shortCode: 'ESZ',
    category: 'AGGREGATOR',
    protocol: 'HYBRID_MCP_API',
    avgSlaDays: 1.9,
    rtoRatePercent: 5.4,
    baseRateInr: 48,
    serviceablePincodesLabel: '29,000+ PINs',
    sandboxBaseUrl: 'https://app.eshipz.com/api/v2',
    productionBaseUrl: 'https://app.eshipz.com/api/v2',
    homeUrl: 'https://www.eshipz.com/',
    signupUrl: 'https://app.eshipz.com/register',
    docsUrl: 'https://www.eshipz.com/api-documentation/',
    authType: 'API_KEY',
    highlights: 'AI courier allocation, tracking registration (/api/v2/tracking/register), ERP/WMS webhooks.',
    requiredFields: [
      { key: 'apiKey', label: 'eShipz API Key (X-API-TOKEN)', type: 'password', required: true, placeholder: 'eShipz API token', envKeys: ['ESHIPZ_API_KEY', 'ESHIPZ_API_TOKEN'] },
      { key: 'accountEmail', label: 'Registered Account Email', type: 'email', required: false, placeholder: 'ops@store.in', envKeys: ['ESHIPZ_EMAIL'] },
      { key: 'webhookSecret', label: 'Webhook Signing Secret', type: 'password', required: false, placeholder: 'Optional webhook secret', envKeys: ['ESHIPZ_WEBHOOK_SECRET'] },
    ],
  },
  clickpost: {
    id: 'clickpost',
    name: 'ClickPost Intelligence',
    shortCode: 'CLP',
    category: 'AGGREGATOR',
    protocol: 'HYBRID_MCP_API',
    avgSlaDays: 1.8,
    rtoRatePercent: 4.9,
    baseRateInr: 55,
    serviceablePincodesLabel: '29,000+ PINs',
    sandboxBaseUrl: 'https://www.clickpost.in/api/v3',
    productionBaseUrl: 'https://www.clickpost.in/api/v3',
    homeUrl: 'https://www.clickpost.ai/',
    signupUrl: 'https://www.clickpost.ai/get-a-demo',
    docsUrl: 'https://docs.clickpost.ai/',
    authType: 'KEY_SECRET',
    highlights: 'Enterprise multi-carrier tracking, automated NDR loops & RTO prediction engine.',
    requiredFields: [
      { key: 'username', label: 'ClickPost Username', type: 'text', required: true, placeholder: 'merchant_username', envKeys: ['CLICKPOST_USERNAME'] },
      { key: 'apiKey', label: 'ClickPost API Key', type: 'password', required: true, placeholder: 'ClickPost API key', envKeys: ['CLICKPOST_API_KEY'] },
      { key: 'serviceabilityUrl', label: 'Serviceability Base URL', type: 'url', required: false, placeholder: 'https://ds.clickpost.in', envKeys: ['CLICKPOST_DS_URL'] },
    ],
  },
  shipmozo: {
    id: 'shipmozo',
    name: 'Shipmozo',
    shortCode: 'SMZ',
    category: 'AGGREGATOR',
    protocol: 'REST_API',
    avgSlaDays: 2.1,
    rtoRatePercent: 6.1,
    baseRateInr: 45,
    serviceablePincodesLabel: '28,000+ PINs',
    sandboxBaseUrl: 'https://shipping-api.com/app/api/v1',
    productionBaseUrl: 'https://shipping-api.com/app/api/v1',
    homeUrl: 'https://shipmozo.com/',
    signupUrl: 'https://app.shipmozo.com/register',
    docsUrl: 'https://shipmozo.com/api-integration',
    authType: 'KEY_SECRET',
    highlights: 'Budget-friendly B2B/B2C & international aggregator with NDR calling.',
    requiredFields: [
      { key: 'apiKey', label: 'Public Key', type: 'text', required: true, placeholder: 'Shipmozo Public Key', envKeys: ['SHIPMOZO_PUBLIC_KEY', 'SHIPMOZO_API_KEY'] },
      { key: 'apiSecret', label: 'Private Key', type: 'password', required: true, placeholder: 'Shipmozo Private Key', envKeys: ['SHIPMOZO_PRIVATE_KEY'] },
    ],
  },
  shyplite: {
    id: 'shyplite',
    name: 'Shyplite',
    shortCode: 'SHY',
    category: 'AGGREGATOR',
    protocol: 'REST_API',
    avgSlaDays: 2.0,
    rtoRatePercent: 6.3,
    baseRateInr: 48,
    serviceablePincodesLabel: '27,000+ PINs',
    sandboxBaseUrl: 'https://api.shyplite.com',
    productionBaseUrl: 'https://api.shyplite.com',
    homeUrl: 'https://www.shyplite.com/',
    signupUrl: 'https://www.shyplite.com/signup',
    docsUrl: 'https://www.shyplite.com/api',
    authType: 'MULTI_KEY',
    highlights: 'Rule-based shipping automation across 30+ carriers.',
    requiredFields: [
      { key: 'sellerId', label: 'Seller ID', type: 'text', required: true, placeholder: 'Shyplite Seller ID', envKeys: ['SHYPLITE_SELLER_ID'] },
      { key: 'appId', label: 'App ID', type: 'text', required: true, placeholder: 'Shyplite App ID', envKeys: ['SHYPLITE_APP_ID'] },
      { key: 'apiKey', label: 'Public Key', type: 'text', required: true, placeholder: 'Shyplite Public Key', envKeys: ['SHYPLITE_PUBLIC_KEY'] },
      { key: 'apiSecret', label: 'Secret Key', type: 'password', required: true, placeholder: 'Shyplite Secret Key', envKeys: ['SHYPLITE_SECRET_KEY'] },
    ],
  },
  rapidshyp: {
    id: 'rapidshyp',
    name: 'RapidShyp',
    shortCode: 'RS',
    category: 'AGGREGATOR',
    protocol: 'REST_API',
    avgSlaDays: 2.0,
    rtoRatePercent: 5.8,
    baseRateInr: 47,
    serviceablePincodesLabel: '29,000+ PINs',
    sandboxBaseUrl: 'https://api.rapidshyp.com/rapidshyp/apis/v1',
    productionBaseUrl: 'https://api.rapidshyp.com/rapidshyp/apis/v1',
    homeUrl: 'https://www.rapidshyp.com/',
    signupUrl: 'https://app.rapidshyp.com/register',
    docsUrl: 'https://docs.rapidshyp.com/',
    authType: 'API_KEY',
    highlights: 'Simplified D2C order, catalog & shipping sync API.',
    requiredFields: [
      { key: 'apiKey', label: 'RapidShyp API Key (rapidshyp-token)', type: 'password', required: true, placeholder: 'rapidshyp-token value', envKeys: ['RAPIDSHYP_API_KEY', 'RAPIDSHYP_TOKEN'] },
      { key: 'pickupLocation', label: 'Pickup Address Name', type: 'text', required: false, placeholder: 'Primary Warehouse', envKeys: ['RAPIDSHYP_PICKUP_NAME'] },
    ],
  },
  shipyaari: {
    id: 'shipyaari',
    name: 'Shipyaari',
    shortCode: 'SY',
    category: 'AGGREGATOR',
    protocol: 'REST_API',
    avgSlaDays: 2.1,
    rtoRatePercent: 6.4,
    baseRateInr: 49,
    serviceablePincodesLabel: '29,000+ PINs',
    sandboxBaseUrl: 'https://stage-api-seller.shipyaari.com/api/v1',
    productionBaseUrl: 'https://api-seller.shipyaari.com/api/v1',
    homeUrl: 'https://www.shipyaari.com/',
    signupUrl: 'https://seller.shipyaari.com/register',
    docsUrl: 'https://docs.shipyaari.com/',
    authType: 'EMAIL_PASSWORD_JWT',
    highlights: 'Dedicated Staging & Production endpoints using JWT Bearer token.',
    requiredFields: [
      { key: 'accountEmail', label: 'Seller Email', type: 'email', required: true, placeholder: 'seller@store.in', envKeys: ['SHIPYAARI_EMAIL'] },
      { key: 'apiSecret', label: 'Seller Password', type: 'password', required: true, placeholder: 'Shipyaari password', envKeys: ['SHIPYAARI_PASSWORD'] },
      { key: 'apiKey', label: 'Bearer JWT Token (Optional)', type: 'password', required: false, placeholder: 'Override JWT Bearer token', envKeys: ['SHIPYAARI_BEARER_TOKEN'] },
    ],
  },
  vamaship: {
    id: 'vamaship',
    name: 'Vamaship Global',
    shortCode: 'VMS',
    category: 'INTERNATIONAL',
    protocol: 'REST_API',
    avgSlaDays: 2.8,
    rtoRatePercent: 4.5,
    baseRateInr: 58,
    serviceablePincodesLabel: '200+ Countries & India',
    sandboxBaseUrl: 'https://ecom3stagingapi.vamaship.com/ecom/api/v1',
    productionBaseUrl: 'https://api.vamaship.com/ecom/v1',
    homeUrl: 'https://www.vamaship.com/',
    signupUrl: 'https://www.vamaship.com/signup',
    docsUrl: 'https://docs.vamaship.com/',
    authType: 'BEARER_TOKEN',
    highlights: 'Dedicated staging & production Bearer token API for domestic & global logistics.',
    requiredFields: [
      { key: 'apiKey', label: 'Bearer API Key', type: 'password', required: true, placeholder: 'Authorization Bearer API key', envKeys: ['VAMASHIP_API_KEY'] },
      { key: 'accountEmail', label: 'Account Email', type: 'email', required: false, placeholder: 'ops@store.in', envKeys: ['VAMASHIP_EMAIL'] },
    ],
  },
  bigship: {
    id: 'bigship',
    name: 'BigShip',
    shortCode: 'BGS',
    category: 'AGGREGATOR',
    protocol: 'REST_API',
    avgSlaDays: 2.2,
    rtoRatePercent: 6.6,
    baseRateInr: 46,
    serviceablePincodesLabel: '29,000+ PINs',
    sandboxBaseUrl: 'https://api.bigship.in/api',
    productionBaseUrl: 'https://api.bigship.in/api',
    homeUrl: 'https://www.bigship.in/',
    signupUrl: 'https://app.bigship.in/register',
    docsUrl: 'https://www.postman.com/bigship-in/',
    authType: 'MULTI_KEY',
    highlights: 'Domestic B2C/B2B & international shipping REST API.',
    requiredFields: [
      { key: 'username', label: 'BigShip Username / Email', type: 'text', required: true, placeholder: 'user@store.in', envKeys: ['BIGSHIP_USERNAME'] },
      { key: 'apiSecret', label: 'Password', type: 'password', required: true, placeholder: 'BigShip password', envKeys: ['BIGSHIP_PASSWORD'] },
      { key: 'apiKey', label: 'Access Key', type: 'password', required: true, placeholder: 'BigShip Access Key', envKeys: ['BIGSHIP_ACCESS_KEY'] },
    ],
  },
  pickrr: {
    id: 'pickrr',
    name: 'Pickrr AI Aggregator',
    shortCode: 'PKR',
    category: 'AGGREGATOR',
    protocol: 'HYBRID_MCP_API',
    avgSlaDays: 2.0,
    rtoRatePercent: 6.5,
    baseRateInr: 48,
    serviceablePincodesLabel: '27,000+ PINs',
    sandboxBaseUrl: 'https://api.pickrr.com/api/v2',
    productionBaseUrl: 'https://api.pickrr.com/api/v2',
    homeUrl: 'https://www.pickrr.com/',
    signupUrl: 'https://www.pickrr.com/signup/',
    docsUrl: 'https://docs.pickrr.com/',
    authType: 'API_KEY',
    requiredFields: [
      { key: 'apiKey', label: 'Pickrr Auth Token', type: 'password', required: true, placeholder: 'Pickrr auth_token', envKeys: ['PICKRR_AUTH_TOKEN'] },
    ],
  },
  nimbuspost: {
    id: 'nimbuspost',
    name: 'NimbusPost',
    shortCode: 'NMB',
    category: 'AGGREGATOR',
    protocol: 'HYBRID_MCP_API',
    avgSlaDays: 2.1,
    rtoRatePercent: 7.0,
    baseRateInr: 46,
    serviceablePincodesLabel: '29,000+ PINs',
    sandboxBaseUrl: 'https://api.nimbuspost.com/v1',
    productionBaseUrl: 'https://api.nimbuspost.com/v1',
    homeUrl: 'https://nimbuspost.com/',
    signupUrl: 'https://ship.nimbuspost.com/users/register',
    docsUrl: 'https://documenter.getpostman.com/view/9692837/TW6tLQmU',
    authType: 'EMAIL_PASSWORD_JWT',
    requiredFields: [
      { key: 'accountEmail', label: 'NimbusPost Email', type: 'email', required: true, placeholder: 'ops@store.in', envKeys: ['NIMBUSPOST_EMAIL'] },
      { key: 'apiSecret', label: 'NimbusPost Password', type: 'password', required: true, placeholder: 'NimbusPost password', envKeys: ['NIMBUSPOST_PASSWORD'] },
      { key: 'apiKey', label: 'API Key (Optional)', type: 'password', required: false, placeholder: 'NimbusPost API key', envKeys: ['NIMBUSPOST_API_KEY'] },
    ],
  },
  ithink: {
    id: 'ithink',
    name: 'iThink Logistics',
    shortCode: 'ITL',
    category: 'AGGREGATOR',
    protocol: 'HYBRID_MCP_API',
    avgSlaDays: 2.2,
    rtoRatePercent: 5.9,
    baseRateInr: 50,
    serviceablePincodesLabel: '26,000+ PINs',
    sandboxBaseUrl: 'https://pre-alpha.ithinklogistics.com/api_v3',
    productionBaseUrl: 'https://api.ithinklogistics.com/api_v3',
    homeUrl: 'https://www.ithinklogistics.com/',
    signupUrl: 'https://my.ithinklogistics.com/register',
    docsUrl: 'https://docs.ithinklogistics.com/',
    authType: 'KEY_SECRET',
    requiredFields: [
      { key: 'apiKey', label: 'Access Token', type: 'password', required: true, placeholder: 'iThink Access Token', envKeys: ['ITHINK_ACCESS_TOKEN'] },
      { key: 'apiSecret', label: 'Secret Key', type: 'password', required: true, placeholder: 'iThink Secret Key', envKeys: ['ITHINK_SECRET_KEY'] },
    ],
  },
  shipway: {
    id: 'shipway',
    name: 'Shipway',
    shortCode: 'SHW',
    category: 'AGGREGATOR',
    protocol: 'REST_API',
    avgSlaDays: 2.2,
    rtoRatePercent: 6.9,
    baseRateInr: 51,
    serviceablePincodesLabel: '25,000+ PINs',
    sandboxBaseUrl: 'https://app.shipway.com/api',
    productionBaseUrl: 'https://app.shipway.com/api',
    homeUrl: 'https://www.shipway.com/',
    signupUrl: 'https://app.shipway.com/register',
    docsUrl: 'https://docs.shipway.com/',
    authType: 'KEY_SECRET',
    requiredFields: [
      { key: 'username', label: 'Shipway Email / Username', type: 'email', required: true, placeholder: 'ops@store.in', envKeys: ['SHIPWAY_USERNAME'] },
      { key: 'apiKey', label: 'License Key', type: 'password', required: true, placeholder: 'Shipway License Key', envKeys: ['SHIPWAY_LICENSE_KEY'] },
    ],
  },
  bluedart: {
    id: 'bluedart',
    name: 'BlueDart Apex Air',
    shortCode: 'BD',
    category: 'COURIER',
    protocol: 'HYBRID_MCP_API',
    avgSlaDays: 1.6,
    rtoRatePercent: 5.1,
    baseRateInr: 85,
    serviceablePincodesLabel: '14,500+ PINs',
    sandboxBaseUrl: 'https://apigateway-sandbox.bluedart.com/in/transportation',
    productionBaseUrl: 'https://apigateway.bluedart.com/in/transportation',
    homeUrl: 'https://www.bluedart.com/',
    signupUrl: 'https://www.bluedart.com/business-enquiry',
    docsUrl: 'https://developer.bluedart.com/',
    authType: 'MULTI_KEY',
    requiredFields: [
      { key: 'apiKey', label: 'Client ID / API Key', type: 'password', required: true, placeholder: 'BlueDart Client ID', envKeys: ['BLUEDART_CLIENT_ID'] },
      { key: 'apiSecret', label: 'Client Secret / License Key', type: 'password', required: true, placeholder: 'BlueDart Secret', envKeys: ['BLUEDART_CLIENT_SECRET'] },
      { key: 'customerCode', label: 'Customer Code', type: 'text', required: true, placeholder: 'e.g. 123456', envKeys: ['BLUEDART_CUSTOMER_CODE'] },
      { key: 'loginId', label: 'Login ID', type: 'text', required: false, placeholder: 'BlueDart Login ID', envKeys: ['BLUEDART_LOGIN_ID'] },
    ],
  },
  dtdc: {
    id: 'dtdc',
    name: 'DTDC Metro Express',
    shortCode: 'DTDC',
    category: 'COURIER',
    protocol: 'REST_API',
    avgSlaDays: 2.5,
    rtoRatePercent: 7.4,
    baseRateInr: 55,
    serviceablePincodesLabel: '14,000+ PINs',
    sandboxBaseUrl: 'https://demodashboardapi.shipsy.in/api/customer/integration',
    productionBaseUrl: 'https://blkboxapi.dtdc.com/dtdc-api',
    homeUrl: 'https://www.dtdc.in/',
    signupUrl: 'https://www.dtdc.in/business-inquiry.asp',
    docsUrl: 'https://developers.dtdc.com/',
    authType: 'KEY_SECRET',
    requiredFields: [
      { key: 'apiKey', label: 'DTDC API Key', type: 'password', required: true, placeholder: 'DTDC api-key', envKeys: ['DTDC_API_KEY'] },
      { key: 'customerCode', label: 'Customer Code', type: 'text', required: true, placeholder: 'DTDC Customer Code', envKeys: ['DTDC_CUSTOMER_CODE'] },
    ],
  },
  xpressbees: {
    id: 'xpressbees',
    name: 'Xpressbees',
    shortCode: 'XB',
    category: 'COURIER',
    protocol: 'REST_API',
    avgSlaDays: 2.2,
    rtoRatePercent: 7.1,
    baseRateInr: 47,
    serviceablePincodesLabel: '20,000+ PINs',
    sandboxBaseUrl: 'https://shipment.xpressbees.com/api',
    productionBaseUrl: 'https://shipment.xpressbees.com/api',
    homeUrl: 'https://www.xpressbees.com/',
    signupUrl: 'https://www.xpressbees.com/ship-with-us',
    docsUrl: 'https://www.xpressbees.com/api-documentation',
    authType: 'EMAIL_PASSWORD_JWT',
    requiredFields: [
      { key: 'accountEmail', label: 'Xpressbees Email', type: 'email', required: true, placeholder: 'ops@store.in', envKeys: ['XPRESSBEES_EMAIL'] },
      { key: 'apiSecret', label: 'Password', type: 'password', required: true, placeholder: 'Xpressbees password', envKeys: ['XPRESSBEES_PASSWORD'] },
    ],
  },
  ecomexpress: {
    id: 'ecomexpress',
    name: 'Ecom Express',
    shortCode: 'ECOM',
    category: 'COURIER',
    protocol: 'REST_API',
    avgSlaDays: 2.4,
    rtoRatePercent: 7.8,
    baseRateInr: 49,
    serviceablePincodesLabel: '27,000+ PINs',
    sandboxBaseUrl: 'https://clbeta.ecomexpress.in/apiv2',
    productionBaseUrl: 'https://api.ecomexpress.in/apiv2',
    homeUrl: 'https://ecomexpress.in/',
    signupUrl: 'https://ecomexpress.in/contact-us/',
    docsUrl: 'https://ecomexpress.in/developers/',
    authType: 'KEY_SECRET',
    requiredFields: [
      { key: 'username', label: 'Username', type: 'text', required: true, placeholder: 'Ecom username', envKeys: ['ECOMEXPRESS_USERNAME'] },
      { key: 'apiSecret', label: 'Password', type: 'password', required: true, placeholder: 'Ecom password', envKeys: ['ECOMEXPRESS_PASSWORD'] },
    ],
  },
  shadowfax: {
    id: 'shadowfax',
    name: 'Shadowfax',
    shortCode: 'SFX',
    category: 'HYPERLOCAL',
    protocol: 'HYBRID_MCP_API',
    avgSlaDays: 1.5,
    rtoRatePercent: 6.4,
    baseRateInr: 58,
    serviceablePincodesLabel: '15,000+ PINs',
    sandboxBaseUrl: 'https://dale.staging.shadowfax.in/api/v3',
    productionBaseUrl: 'https://dale.shadowfax.in/api/v3',
    homeUrl: 'https://www.shadowfax.in/',
    signupUrl: 'https://www.shadowfax.in/contact',
    docsUrl: 'https://dale.shadowfax.in/docs/',
    authType: 'API_KEY',
    requiredFields: [
      { key: 'apiKey', label: 'Authorization Token', type: 'password', required: true, placeholder: 'Shadowfax API token', envKeys: ['SHADOWFAX_API_TOKEN'] },
    ],
  },
  porter: {
    id: 'porter',
    name: 'Porter Same-Day',
    shortCode: 'PRT',
    category: 'HYPERLOCAL',
    protocol: 'MCP_SERVER',
    avgSlaDays: 0.4,
    rtoRatePercent: 3.2,
    baseRateInr: 79,
    serviceablePincodesLabel: '22+ Metro Cities',
    sandboxBaseUrl: 'https://pfe-apigw-uat.porter.in/v1',
    productionBaseUrl: 'https://pfe-apigw.porter.in/v1',
    homeUrl: 'https://porter.in/',
    signupUrl: 'https://porter.in/enterprise',
    docsUrl: 'https://porter.in/enterprise/api-docs',
    authType: 'API_KEY',
    requiredFields: [
      { key: 'apiKey', label: 'X-API-KEY', type: 'password', required: true, placeholder: 'Porter Enterprise API Key', envKeys: ['PORTER_API_KEY'] },
    ],
  },
  dhl: {
    id: 'dhl',
    name: 'DHL Express Global',
    shortCode: 'DHL',
    category: 'INTERNATIONAL',
    protocol: 'HYBRID_MCP_API',
    avgSlaDays: 3.5,
    rtoRatePercent: 2.1,
    baseRateInr: 890,
    serviceablePincodesLabel: '220+ Countries',
    sandboxBaseUrl: 'https://express.api.dhl.com/mydhlapi/test',
    productionBaseUrl: 'https://express.api.dhl.com/mydhlapi',
    homeUrl: 'https://www.dhl.com/in-en/home.html',
    signupUrl: 'https://www.dhl.com/in-en/home/get-a-quote/open-an-account.html',
    docsUrl: 'https://developer.dhl.com/api-reference/dhl-express-mydhl-api',
    authType: 'CLIENT_ID_SECRET',
    requiredFields: [
      { key: 'apiKey', label: 'API Key / Username', type: 'text', required: true, placeholder: 'DHL API Key', envKeys: ['DHL_API_KEY'] },
      { key: 'apiSecret', label: 'API Secret / Password', type: 'password', required: true, placeholder: 'DHL API Secret', envKeys: ['DHL_API_SECRET'] },
      { key: 'accountNumber', label: 'DHL Account Number', type: 'text', required: true, placeholder: '9-digit Account #', envKeys: ['DHL_ACCOUNT_NUMBER'] },
    ],
  },
  fedex: {
    id: 'fedex',
    name: 'FedEx International',
    shortCode: 'FDX',
    category: 'INTERNATIONAL',
    protocol: 'REST_API',
    avgSlaDays: 3.8,
    rtoRatePercent: 2.4,
    baseRateInr: 920,
    serviceablePincodesLabel: '220+ Countries',
    sandboxBaseUrl: 'https://apis-sandbox.fedex.com/ship/v1',
    productionBaseUrl: 'https://apis.fedex.com/ship/v1',
    homeUrl: 'https://www.fedex.com/en-in/home.html',
    signupUrl: 'https://www.fedex.com/en-in/open-account.html',
    docsUrl: 'https://developer.fedex.com/api/en-in/home.html',
    authType: 'CLIENT_ID_SECRET',
    requiredFields: [
      { key: 'apiKey', label: 'Client ID (API Key)', type: 'text', required: true, placeholder: 'FedEx Client ID', envKeys: ['FEDEX_CLIENT_ID'] },
      { key: 'apiSecret', label: 'Client Secret', type: 'password', required: true, placeholder: 'FedEx Client Secret', envKeys: ['FEDEX_CLIENT_SECRET'] },
      { key: 'accountNumber', label: 'FedEx Account Number', type: 'text', required: true, placeholder: 'FedEx Account #', envKeys: ['FEDEX_ACCOUNT_NUMBER'] },
    ],
  },
};

export function readAggregatorEnvCredentials(id: string): Record<string, string> {
  const spec = AGGREGATOR_SPECS[id];
  if (!spec) return {};
  const found: Record<string, string> = {};
  for (const field of spec.requiredFields) {
    for (const ek of field.envKeys || []) {
      const v = String(process.env[ek] || '').trim();
      if (v) {
        found[field.key] = v;
        break;
      }
    }
  }
  return found;
}

export function isAggregatorEnvConfigured(id: string): boolean {
  const spec = AGGREGATOR_SPECS[id];
  if (!spec) return false;
  const envVals = readAggregatorEnvCredentials(id);
  const req = spec.requiredFields.filter((f) => f.required);
  if (req.length === 0) return Object.keys(envVals).length > 0;
  return req.every((f) => Boolean(envVals[f.key]));
}
