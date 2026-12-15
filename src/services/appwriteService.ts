import { Client, Databases, Storage, Users, ID, Query, Permission, Role } from 'node-appwrite';

/**
 * Appwrite 3-in-1 Cloud Service for SellerHub
 * Combines Authentication, Document Database, and Object Storage
 */

// Environment Variables with fallbacks
const ENDPOINT = process.env.APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1';
const PROJECT_ID = process.env.APPWRITE_PROJECT_ID || '';
const API_KEY = process.env.APPWRITE_API_KEY || '';

export const DATABASE_ID = process.env.APPWRITE_DATABASE_ID || 'sellerhub_db';
export const BUCKET_PRODUCTS = process.env.APPWRITE_BUCKET_PRODUCTS || 'product-images';
export const BUCKET_DOCUMENTS = process.env.APPWRITE_BUCKET_DOCS || 'order-documents';

// Initialize the Server SDK Client
const client = new Client();

if (ENDPOINT && PROJECT_ID && API_KEY) {
  client
    .setEndpoint(ENDPOINT)
    .setProject(PROJECT_ID)
    .setKey(API_KEY);
}

export const appwriteDatabases = new Databases(client);
export const appwriteStorage = new Storage(client);
export const appwriteUsers = new Users(client);

/**
 * Check if Appwrite is configured with real credentials
 */
export function isAppwriteConfigured(): boolean {
  return Boolean(PROJECT_ID && API_KEY && PROJECT_ID !== 'your_project_id');
}

// =========================================================================
// 1. AUTHENTICATION SERVICE (Merchants, Team Members & Buyers)
// =========================================================================

export const AppwriteAuth = {
  /**
   * Register a new merchant account
   */
  async registerMerchant(email: string, password: string, name: string, storeId: string) {
    if (!isAppwriteConfigured()) {
      return { success: false, fallback: true, message: 'Appwrite credentials not set in .env' };
    }
    try {
      const user = await appwriteUsers.create(
        ID.unique(),
        email,
        undefined, // phone
        password,
        name
      );

      // Store custom merchant metadata
      await appwriteUsers.updatePrefs(user.$id, {
        storeId,
        role: 'MERCHANT_OWNER',
        registeredAt: new Date().toISOString()
      });

      return { success: true, user };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  },

  /**
   * Fetch merchant details by Appwrite User ID
   */
  async getMerchant(userId: string) {
    if (!isAppwriteConfigured()) return null;
    try {
      return await appwriteUsers.get(userId);
    } catch {
      return null;
    }
  }
};

// =========================================================================
// 2. DATABASE SERVICE (Products, Orders, Customers, Inventory)
// =========================================================================

export const AppwriteDB = {
  /**
   * Create an order document in Appwrite
   */
  async createOrder(orderData: any) {
    if (!isAppwriteConfigured()) return null;
    try {
      return await appwriteDatabases.createDocument(
        DATABASE_ID,
        'orders',
        orderData.id || ID.unique(),
        {
          orderNumber: orderData.orderNumber,
          storeId: orderData.storeId,
          totalAmount: Number(orderData.totalAmount),
          status: orderData.status,
          paymentMethod: orderData.paymentMethod || 'UPI',
          customerName: orderData.customer?.name || '',
          customerCity: orderData.customer?.city || '',
          customerPhone: orderData.customer?.phone || '',
          createdAt: orderData.createdAt || new Date().toISOString()
        }
      );
    } catch (err: any) {
      console.error('[AppwriteDB.createOrder Error]:', err.message);
      return null;
    }
  },

  /**
   * Fetch all orders for a store with filtering & sorting
   */
  async getOrders(storeId: string, limit = 50) {
    if (!isAppwriteConfigured()) return null;
    try {
      return await appwriteDatabases.listDocuments(
        DATABASE_ID,
        'orders',
        [
          Query.equal('storeId', storeId),
          Query.orderDesc('createdAt'),
          Query.limit(limit)
        ]
      );
    } catch (err: any) {
      console.error('[AppwriteDB.getOrders Error]:', err.message);
      return null;
    }
  },

  /**
   * Update product stock level in real-time
   */
  async updateStock(productId: string, newStock: number) {
    if (!isAppwriteConfigured()) return null;
    try {
      return await appwriteDatabases.updateDocument(
        DATABASE_ID,
        'products',
        productId,
        { stock: newStock }
      );
    } catch (err: any) {
      console.error('[AppwriteDB.updateStock Error]:', err.message);
      return null;
    }
  }
};

// =========================================================================
// 3. OBJECT STORAGE SERVICE (Product Photos, PDF Manifests & Invoices)
// =========================================================================

export const AppwriteStorage = {
  /**
   * Upload product image or catalog asset
   */
  async uploadProductImage(fileBuffer: Buffer, fileName: string, mimeType = 'image/png') {
    if (!isAppwriteConfigured()) return null;
    try {
      // In node-appwrite, use InputFile from buffer
      const { InputFile } = await import('node-appwrite/file');
      const file = InputFile.fromBuffer(fileBuffer, fileName);

      const uploaded = await appwriteStorage.createFile(
        BUCKET_PRODUCTS,
        ID.unique(),
        file,
        [Permission.read(Role.any())] // Public read for storefront display
      );

      // Return public direct CDN view URL
      const viewUrl = `${ENDPOINT}/storage/buckets/${BUCKET_PRODUCTS}/files/${uploaded.$id}/view?project=${PROJECT_ID}`;
      return { success: true, fileId: uploaded.$id, url: viewUrl };
    } catch (err: any) {
      console.error('[AppwriteStorage.upload Error]:', err.message);
      return { success: false, error: err.message };
    }
  },

  /**
   * Upload order shipping slip / GST invoice PDF
   */
  async uploadInvoicePdf(pdfBuffer: Buffer, orderNumber: string) {
    if (!isAppwriteConfigured()) return null;
    try {
      const { InputFile } = await import('node-appwrite/file');
      const file = InputFile.fromBuffer(pdfBuffer, `invoice-${orderNumber}.pdf`);

      const uploaded = await appwriteStorage.createFile(
        BUCKET_DOCUMENTS,
        ID.unique(),
        file
      );

      const downloadUrl = `${ENDPOINT}/storage/buckets/${BUCKET_DOCUMENTS}/files/${uploaded.$id}/download?project=${PROJECT_ID}`;
      return { success: true, fileId: uploaded.$id, downloadUrl };
    } catch (err: any) {
      console.error('[AppwriteStorage.uploadInvoice Error]:', err.message);
      return { success: false, error: err.message };
    }
  }
};

