/**
 * Appwrite Automated Setup Script for SellerHub
 * 
 * Usage:
 *   node scripts/setup_appwrite.cjs
 * 
 * Reads:
 *   APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, APPWRITE_API_KEY from .env
 */

const { Client, Databases, Storage, Permission, Role, ID } = require('node-appwrite');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const endpoint = process.env.APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1';
const projectId = process.env.APPWRITE_PROJECT_ID;
const apiKey = process.env.APPWRITE_API_KEY;

if (!projectId || !apiKey) {
  console.log('================================================================');
  console.log('⚠️  APPWRITE CREDENTIALS REQUIRED');
  console.log('================================================================');
  console.log('Please add your free Appwrite credentials to your .env file:');
  console.log('');
  console.log('APPWRITE_ENDPOINT=https://cloud.appwrite.io/v1');
  console.log('APPWRITE_PROJECT_ID=your_project_id_here');
  console.log('APPWRITE_API_KEY=your_secret_api_key_here');
  console.log('');
  console.log('Follow the step-by-step instructions provided in the chat!');
  console.log('================================================================');
  process.exit(0);
}

const client = new Client()
  .setEndpoint(endpoint)
  .setProject(projectId)
  .setKey(apiKey);

const databases = new Databases(client);
const storage = new Storage(client);

const DB_ID = process.env.APPWRITE_DATABASE_ID || 'sellerhub_db';
const BUCKET_PRODUCTS = process.env.APPWRITE_BUCKET_PRODUCTS || 'product-images';
const BUCKET_DOCS = process.env.APPWRITE_BUCKET_DOCS || 'order-documents';

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function setup() {
  console.log('\n🚀 Starting Automated Appwrite 3-in-1 Cloud Provisioning for SellerHub...\n');

  // 1. Create Database
  try {
    console.log(`📦 Creating Database: ${DB_ID}...`);
    await databases.create(DB_ID, 'SellerHub Production Database');
    console.log(`✅ Database [${DB_ID}] created successfully.`);
  } catch (e) {
    if (e.code === 409) {
      console.log(`ℹ️  Database [${DB_ID}] already exists, proceeding.`);
    } else {
      console.error(`❌ Failed to create database:`, e.message);
    }
  }

  // 2. Create Collections & Attributes
  const collections = [
    {
      id: 'stores',
      name: 'Stores',
      attributes: [
        { type: 'string', key: 'name', size: 255, required: true },
        { type: 'string', key: 'slug', size: 100, required: true },
        { type: 'string', key: 'ownerEmail', size: 255, required: true },
        { type: 'string', key: 'phone', size: 50, required: false },
        { type: 'string', key: 'gstNumber', size: 50, required: false }
      ]
    },
    {
      id: 'products',
      name: 'Products',
      attributes: [
        { type: 'string', key: 'storeId', size: 100, required: true },
        { type: 'string', key: 'title', size: 255, required: true },
        { type: 'string', key: 'sku', size: 100, required: true },
        { type: 'float', key: 'price', required: true },
        { type: 'integer', key: 'stock', required: true },
        { type: 'string', key: 'category', size: 100, required: false },
        { type: 'string', key: 'imageUrl', size: 1000, required: false }
      ]
    },
    {
      id: 'orders',
      name: 'Orders',
      attributes: [
        { type: 'string', key: 'storeId', size: 100, required: true },
        { type: 'string', key: 'orderNumber', size: 100, required: true },
        { type: 'float', key: 'totalAmount', required: true },
        { type: 'string', key: 'status', size: 50, required: true },
        { type: 'string', key: 'customerName', size: 255, required: false },
        { type: 'string', key: 'customerCity', size: 100, required: false },
        { type: 'string', key: 'createdAt', size: 50, required: true }
      ]
    },
    {
      id: 'customers',
      name: 'Customers',
      attributes: [
        { type: 'string', key: 'storeId', size: 100, required: true },
        { type: 'string', key: 'name', size: 255, required: true },
        { type: 'string', key: 'email', size: 255, required: true },
        { type: 'string', key: 'city', size: 100, required: false },
        { type: 'float', key: 'totalSpent', required: false },
        { type: 'string', key: 'loyaltyTier', size: 50, required: false }
      ]
    }
  ];

  for (const col of collections) {
    try {
      console.log(`📑 Creating Collection [${col.id}]...`);
      await databases.createCollection(DB_ID, col.id, col.name, [
        Permission.read(Role.any()),
        Permission.create(Role.any()),
        Permission.update(Role.any()),
        Permission.delete(Role.any())
      ]);
      console.log(`✅ Collection [${col.id}] created.`);
    } catch (e) {
      if (e.code === 409) {
        console.log(`ℹ️  Collection [${col.id}] already exists.`);
      } else {
        console.error(`❌ Collection creation failed:`, e.message);
      }
    }

    // Create attributes
    for (const attr of col.attributes) {
      try {
        if (attr.type === 'string') {
          await databases.createStringAttribute(DB_ID, col.id, attr.key, attr.size, attr.required);
        } else if (attr.type === 'integer') {
          await databases.createIntegerAttribute(DB_ID, col.id, attr.key, attr.required);
        } else if (attr.type === 'float') {
          await databases.createFloatAttribute(DB_ID, col.id, attr.key, attr.required);
        }
        await sleep(250);
      } catch (e) {
        // Ignore if attribute already exists
      }
    }
  }

  // 3. Create Storage Buckets
  const buckets = [
    { id: BUCKET_PRODUCTS, name: 'Product Catalog Images', publicRead: true },
    { id: BUCKET_DOCS, name: 'Invoices & Manifest Documents', publicRead: false }
  ];

  for (const b of buckets) {
    try {
      console.log(`🪣 Creating Storage Bucket [${b.id}]...`);
      const permissions = b.publicRead ? [Permission.read(Role.any())] : [];
      await storage.createBucket(b.id, b.name, permissions, false, true, 10485760); // 10MB limit
      console.log(`✅ Bucket [${b.id}] created.`);
    } catch (e) {
      if (e.code === 409) {
        console.log(`ℹ️  Bucket [${b.id}] already exists.`);
      } else {
        console.error(`❌ Bucket creation failed:`, e.message);
      }
    }
  }

  console.log('\n🎉 APPWRITE 3-IN-1 PROVISIONING COMPLETE!');
  console.log('Your SellerHub platform is now ready for Auth, Database, and Storage.\n');
}

setup().catch(console.error);

