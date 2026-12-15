/**
 * Custom Schema & Content Model Service (Flow 17)
 *
 * Purpose:
 * Enables merchants to create custom data types and content models without raw SQL.
 *
 * Supported Field Types:
 *   - text      : Single-line or multi-line text with min/max length and pattern validation
 *   - number    : Numeric values with min/max bounds
 *   - date      : ISO 8601 timestamps and calendar dates
 *   - boolean   : True/false toggle states
 *   - image     : Image URLs and asset storage links
 *   - reference : Foreign references to other schemas or system entities (products, orders, etc.)
 *   - enum      : Constrained selection from an explicit array of options
 *   - json      : Arbitrary structured JSON objects or arrays
 *   - richtext  : HTML/Markdown rich editorial content
 *
 * Capabilities:
 *   1. System schema validation (identifiers, uniqueness, type consistency, enum options)
 *   2. Server-side record / content entry validation enforced on create & update
 *   3. Auto-generated admin UI metadata (form schema widgets, table columns, formatters, filters)
 *   4. Advanced mode SQL migration generator (DDL table, check constraints, indexes, RLS policies, up/down scripts)
 *   5. Persistence to Supabase Postgres (custom_records / content_entries) and local DB
 */

import { isSupabaseConfigured, supabaseAdmin } from './supabaseService.js';
import { db } from '../db/database.js';
import { emit } from '../hooks/registry.js';
import type {
  ContentFieldType,
  ContentFieldDefinition,
  CustomFieldDefinition,
  ContentTypeSchema,
  CustomSchema,
  ContentEntry,
  CustomRecord,
  AdminUiConfig,
  AdminUiFormField,
  AdminUiTableColumn,
  SqlMigrationResult,
} from '../db/schema.js';

export type {
  ContentFieldType,
  ContentFieldDefinition,
  CustomFieldDefinition,
  ContentTypeSchema,
  CustomSchema,
  ContentEntry,
  CustomRecord,
  AdminUiConfig,
  AdminUiFormField,
  AdminUiTableColumn,
  SqlMigrationResult,
};

// In-memory fallback repository when running offline or without remote DB
const localSchemas: CustomSchema[] = [];
const localRecords: CustomRecord[] = [];

export class CustomSchemaService {
  // ---------------------------------------------------------------------------
  // 1. SCHEMA VALIDATION
  // ---------------------------------------------------------------------------

  /**
   * Validates a content type / schema definition before creation or update.
   */
  public static validateSchema(schemaInput: {
    name: string;
    slug: string;
    fields: CustomFieldDefinition[];
  }): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!schemaInput.name || typeof schemaInput.name !== 'string' || schemaInput.name.trim().length < 2) {
      errors.push('Schema name is required and must be at least 2 characters.');
    }

    if (!schemaInput.slug || typeof schemaInput.slug !== 'string' || schemaInput.slug.trim().length < 2) {
      errors.push('Schema slug is required and must be at least 2 characters.');
    } else if (!/^[a-z0-9_-]+$/i.test(schemaInput.slug)) {
      errors.push('Schema slug must contain only alphanumeric characters, dashes, or underscores.');
    }

    if (!Array.isArray(schemaInput.fields) || schemaInput.fields.length === 0) {
      errors.push('At least one field definition is required.');
      return { valid: false, errors };
    }

    const fieldNames = new Set<string>();
    const reservedNames = new Set([
      'id',
      'storeid',
      'schemaid',
      'createdat',
      'updatedat',
      'createdby',
    ]);

    const allowedTypes = new Set([
      'text',
      'number',
      'date',
      'boolean',
      'image',
      'reference',
      'enum',
      'json',
      'richtext',
      'image_url',
      'JSON',
    ]);

    for (const field of schemaInput.fields) {
      if (!field.name || typeof field.name !== 'string' || field.name.trim().length === 0) {
        errors.push('All fields must have a valid name.');
        continue;
      }

      const lowerName = field.name.toLowerCase();
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(field.name)) {
        errors.push(
          `Field "${field.name}" must start with a letter/underscore and contain only alphanumeric characters.`
        );
      }

      if (reservedNames.has(lowerName)) {
        errors.push(`Field name "${field.name}" is a reserved system attribute and cannot be used.`);
      }

      if (fieldNames.has(lowerName)) {
        errors.push(`Duplicate field name "${field.name}" found in schema.`);
      }
      fieldNames.add(lowerName);

      if (!allowedTypes.has(field.type)) {
        errors.push(
          `Field "${field.name}" has invalid type "${field.type}". Supported types: text, number, date, boolean, image, reference, enum, json.`
        );
      }

      if (field.type === 'enum') {
        if (!Array.isArray(field.options) || field.options.length === 0) {
          errors.push(`Enum field "${field.name}" must specify a non-empty array of options.`);
        }
      }

      if (field.type === 'reference') {
        if (
          !field.referenceTarget ||
          typeof field.referenceTarget !== 'string' ||
          field.referenceTarget.trim().length === 0
        ) {
          errors.push(
            `Reference field "${field.name}" must specify a referenceTarget (e.g. products, orders, blogs).`
          );
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }

  // ---------------------------------------------------------------------------
  // 2. SERVER-SIDE RECORD / ENTRY VALIDATION
  // ---------------------------------------------------------------------------

  /**
   * Validates a record payload against the schema field definitions.
   */
  public static validateRecordData(
    schema: CustomSchema,
    data: Record<string, any>
  ): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!data || typeof data !== 'object') {
      return { valid: false, errors: ['Record payload must be a JSON object.'] };
    }

    for (const field of schema.fields) {
      const val = data[field.name];

      // 1. Required check
      const isMissing =
        val === undefined ||
        val === null ||
        (typeof val === 'string' && val.trim() === '') ||
        (Array.isArray(val) && val.length === 0 && field.type === 'enum');

      if (field.required && isMissing) {
        errors.push(`Field "${field.label || field.name}" is required.`);
        continue;
      }

      // If optional and not provided, skip type checks
      if (val === undefined || val === null || val === '') {
        continue;
      }

      const normalizedType = field.type.toLowerCase();

      switch (normalizedType) {
        case 'text':
        case 'richtext': {
          if (typeof val !== 'string') {
            errors.push(`Field "${field.name}" must be a string.`);
          } else {
            if (field.validation?.min !== undefined && val.length < field.validation.min) {
              errors.push(
                `Field "${field.name}" must have at least ${field.validation.min} characters.`
              );
            }
            if (field.validation?.max !== undefined && val.length > field.validation.max) {
              errors.push(
                `Field "${field.name}" must not exceed ${field.validation.max} characters.`
              );
            }
            if (field.validation?.pattern) {
              try {
                const re = new RegExp(field.validation.pattern);
                if (!re.test(val)) {
                  errors.push(`Field "${field.name}" does not match required format pattern.`);
                }
              } catch {
                // Ignore invalid regex in user config
              }
            }
          }
          break;
        }

        case 'number': {
          const num = typeof val === 'number' ? val : Number(val);
          if (typeof val === 'boolean' || isNaN(num)) {
            errors.push(`Field "${field.name}" must be a valid number.`);
          } else {
            if (field.validation?.min !== undefined && num < field.validation.min) {
              errors.push(`Field "${field.name}" must be at least ${field.validation.min}.`);
            }
            if (field.validation?.max !== undefined && num > field.validation.max) {
              errors.push(`Field "${field.name}" must be at most ${field.validation.max}.`);
            }
          }
          break;
        }

        case 'date': {
          if (typeof val !== 'string' && typeof val !== 'number' && !(val instanceof Date)) {
            errors.push(`Field "${field.name}" must be a valid date or timestamp string.`);
          } else {
            const d = new Date(val);
            if (isNaN(d.getTime())) {
              errors.push(`Field "${field.name}" must be a valid date or timestamp.`);
            }
          }
          break;
        }

        case 'boolean': {
          if (typeof val !== 'boolean' && val !== 'true' && val !== 'false') {
            errors.push(`Field "${field.name}" must be a boolean.`);
          }
          break;
        }

        case 'image':
        case 'image_url': {
          if (typeof val !== 'string') {
            errors.push(`Field "${field.name}" must be a valid image URL.`);
          } else {
            const trimmed = val.trim();
            const isValidUrl =
              trimmed.startsWith('http://') ||
              trimmed.startsWith('https://') ||
              trimmed.startsWith('/') ||
              trimmed.startsWith('data:image/') ||
              /^https?:\/\//i.test(trimmed);
            if (!isValidUrl) {
              errors.push(`Field "${field.name}" must be a valid image URL.`);
            }
          }
          break;
        }

        case 'reference': {
          if (typeof val !== 'string' || val.trim().length === 0) {
            errors.push(`Field "${field.name}" must be a valid reference identifier.`);
          }
          break;
        }

        case 'enum': {
          const options = field.options || [];
          if (!options.map(String).includes(String(val))) {
            errors.push(`Field "${field.name}" must be one of: ${options.join(', ')}.`);
          }
          break;
        }

        case 'json': {
          if (typeof val === 'string') {
            try {
              JSON.parse(val);
            } catch {
              errors.push(`Field "${field.name}" must be valid JSON.`);
            }
          } else if (typeof val !== 'object' || val === null) {
            errors.push(`Field "${field.name}" must be a JSON object or array.`);
          }
          break;
        }

        default:
          break;
      }
    }

    return { valid: errors.length === 0, errors };
  }

  // ---------------------------------------------------------------------------
  // 3. AUTO-GENERATED ADMIN UI
  // ---------------------------------------------------------------------------

  /**
   * Auto-generates form schema, table columns, formatters, and filters for the Admin UI.
   */
  public static generateAdminUi(schema: CustomSchema): AdminUiConfig {
    const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ');

    const formSchema: AdminUiFormField[] = schema.fields.map((field) => {
      const type = field.type.toLowerCase();
      let widget: AdminUiFormField['widget'] = 'text_input';

      if (type === 'text') {
        widget = field.validation?.max && field.validation.max > 255 ? 'textarea' : 'text_input';
      } else if (type === 'richtext') {
        widget = 'rich_text_editor';
      } else if (type === 'number') {
        widget = 'number_input';
      } else if (type === 'date') {
        widget = 'date_picker';
      } else if (type === 'boolean') {
        widget = 'toggle';
      } else if (type === 'image' || type === 'image_url') {
        widget = 'image_uploader';
      } else if (type === 'reference') {
        widget = 'reference_select';
      } else if (type === 'enum') {
        widget = 'select';
      } else if (type === 'json') {
        widget = 'json_editor';
      }

      return {
        name: field.name,
        label: field.label || capitalize(field.name),
        widget,
        required: field.required ?? false,
        defaultValue: field.defaultValue,
        placeholder: field.placeholder || `Enter ${field.label || field.name}...`,
        helpText: field.helpText,
        options: field.options?.map((opt) => ({ label: opt, value: opt })),
        referenceTarget: field.referenceTarget,
        validation: field.validation,
      };
    });

    const tableColumns: AdminUiTableColumn[] = [
      {
        key: 'slug',
        title: 'Slug',
        type: 'text',
        sortable: true,
        filterable: false,
        formatter: 'text',
      },
    ];

    schema.fields.forEach((field) => {
      if (field.isListVisible === false) return;
      const type = field.type.toLowerCase();

      let formatter: AdminUiTableColumn['formatter'] = 'text';
      if (type === 'enum') formatter = 'badge';
      else if (type === 'image' || type === 'image_url') formatter = 'image_thumbnail';
      else if (type === 'date') formatter = 'date';
      else if (type === 'boolean') formatter = 'boolean_pill';
      else if (type === 'json') formatter = 'json_badge';
      else if (type === 'reference') formatter = 'reference_link';

      tableColumns.push({
        key: field.name,
        title: field.label || capitalize(field.name),
        type: field.type,
        sortable: ['number', 'date', 'text'].includes(type),
        filterable: field.isFilterable ?? ['enum', 'boolean', 'date'].includes(type),
        formatter,
      });
    });

    tableColumns.push(
      {
        key: 'published',
        title: 'Published',
        type: 'boolean',
        sortable: true,
        filterable: true,
        formatter: 'boolean_pill',
      },
      {
        key: 'updatedAt',
        title: 'Last Modified',
        type: 'date',
        sortable: true,
        filterable: false,
        formatter: 'date',
      }
    );

    const searchableFields = schema.fields
      .filter((f) => ['text', 'richtext'].includes(f.type.toLowerCase()))
      .map((f) => f.name);

    const filterableFields = tableColumns.filter((c) => c.filterable).map((c) => c.key);

    return {
      title: schema.name,
      slug: schema.slug,
      description: schema.description,
      icon: schema.icon || 'database',
      formSchema,
      tableColumns,
      searchConfig: {
        searchableFields: ['slug', ...searchableFields],
        defaultSortField: 'updatedAt',
        defaultSortOrder: 'desc',
      },
      filterConfig: {
        filterableFields,
      },
    };
  }

  // ---------------------------------------------------------------------------
  // 4. ADVANCED MODE: SQL MIGRATION GENERATOR
  // ---------------------------------------------------------------------------

  /**
   * Generates a complete PostgreSQL DDL migration script for a custom content model.
   */
  public static generateSqlMigration(storeId: string, schema: CustomSchema): SqlMigrationResult {
    const cleanSlug = schema.slug.toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const tableName = `store_content_${cleanSlug}`;

    const columnDefs: string[] = [];
    const additionalIndexes: string[] = [];

    for (const field of schema.fields) {
      const colName = field.name.toLowerCase().replace(/[^a-z0-9_]/g, '_');
      const type = field.type.toLowerCase();
      let sqlColType = 'TEXT';

      switch (type) {
        case 'text':
        case 'richtext':
          sqlColType = field.validation?.max ? `VARCHAR(${field.validation.max})` : 'TEXT';
          break;
        case 'number':
          sqlColType = 'NUMERIC(14, 2)';
          break;
        case 'date':
          sqlColType = 'TIMESTAMPTZ';
          break;
        case 'boolean':
          sqlColType = 'BOOLEAN DEFAULT false';
          break;
        case 'image':
        case 'image_url':
          sqlColType = 'TEXT';
          break;
        case 'reference':
          sqlColType = 'TEXT';
          additionalIndexes.push(
            `CREATE INDEX IF NOT EXISTS idx_${tableName}_${colName} ON public.${tableName}(store_id, ${colName});`
          );
          break;
        case 'enum': {
          const optionsSql = (field.options || [])
            .map((o) => `'${o.replace(/'/g, "''")}'`)
            .join(', ');
          sqlColType = `TEXT CHECK (${colName} IN (${optionsSql}))`;
          additionalIndexes.push(
            `CREATE INDEX IF NOT EXISTS idx_${tableName}_${colName} ON public.${tableName}(store_id, ${colName});`
          );
          break;
        }
        case 'json':
          sqlColType = "JSONB DEFAULT '{}'::jsonb";
          break;
        default:
          sqlColType = 'TEXT';
          break;
      }

      const notNull = field.required ? ' NOT NULL' : '';
      columnDefs.push(`    ${colName} ${sqlColType}${notNull}`);
    }

    const upSql = `-- =========================================================================
-- MIGRATION: Content Model "${schema.name}" (${schema.slug})
-- Store: ${storeId}
-- Generated at: ${new Date().toISOString()}
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.${tableName} (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    slug TEXT,
${columnDefs.join(',\n')},
    raw_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    published BOOLEAN NOT NULL DEFAULT true,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_by TEXT NOT NULL DEFAULT 'seller'
);

-- Core Indexes
CREATE INDEX IF NOT EXISTS idx_${tableName}_store ON public.${tableName}(store_id);
CREATE INDEX IF NOT EXISTS idx_${tableName}_slug ON public.${tableName}(store_id, slug);
CREATE INDEX IF NOT EXISTS idx_${tableName}_published ON public.${tableName}(store_id, published);
${additionalIndexes.join('\n')}

-- Row Level Security
ALTER TABLE public.${tableName} ENABLE ROW LEVEL SECURITY;

-- Public storefront can view published entries
CREATE POLICY "Public read published ${tableName}"
ON public.${tableName} FOR SELECT
USING (published = true);

-- Store admins have full control
CREATE POLICY "Admins manage ${tableName}"
ON public.${tableName} FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));
`;

    const downSql = `-- Rollback Content Model "${schema.name}" (${schema.slug})
DROP TABLE IF EXISTS public.${tableName} CASCADE;
`;

    return { tableName, upSql, downSql };
  }

  // ---------------------------------------------------------------------------
  // 5. SCHEMA CRUD
  // ---------------------------------------------------------------------------

  /**
   * List all custom schemas defined for a store.
   */
  public static async listSchemas(storeId: string): Promise<CustomSchema[]> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabaseAdmin
          .from('custom_schemas')
          .select('*')
          .eq('store_id', storeId)
          .order('created_at', { ascending: true });

        if (!error && data) {
          return data.map(this.mapDbSchema);
        }
      } catch (err) {
        console.warn('[CustomSchemaService] Remote fetch failed, using local store:', err);
      }
    }

    if (!db.customSchemas) db.customSchemas = [];
    const combined = [...localSchemas, ...db.customSchemas];
    const unique = new Map<string, CustomSchema>();
    for (const s of combined) {
      if (s.storeId === storeId) unique.set(s.id, s);
    }
    return Array.from(unique.values());
  }

  /**
   * Get schema by ID or slug.
   */
  public static async getSchema(
    storeId: string,
    schemaIdOrSlug: string
  ): Promise<CustomSchema | null> {
    const schemas = await this.listSchemas(storeId);
    return schemas.find((s) => s.id === schemaIdOrSlug || s.slug === schemaIdOrSlug) || null;
  }

  /**
   * Create a new custom content type schema.
   */
  public static async createSchema(
    storeId: string,
    params: {
      name: string;
      slug: string;
      description?: string;
      icon?: string;
      fields: CustomFieldDefinition[];
      createdBy?: string;
    }
  ): Promise<CustomSchema> {
    const validation = this.validateSchema({
      name: params.name,
      slug: params.slug,
      fields: params.fields,
    });
    if (!validation.valid) {
      throw new Error(`Schema validation failed: ${validation.errors.join(', ')}`);
    }

    const existing = await this.getSchema(storeId, params.slug);
    if (existing) {
      throw new Error(`A schema with slug "${params.slug}" already exists in store "${storeId}".`);
    }

    const newSchema: CustomSchema = {
      id: `schema_${params.slug}_${Date.now()}`,
      storeId,
      name: params.name,
      slug: params.slug,
      description: params.description,
      icon: params.icon || 'database',
      fields: params.fields,
      isSystem: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: params.createdBy || 'seller',
    };

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin.from('custom_schemas').insert({
          id: newSchema.id,
          store_id: storeId,
          name: newSchema.name,
          slug: newSchema.slug,
          description: newSchema.description,
          icon: newSchema.icon,
          fields: newSchema.fields,
          is_system: false,
          created_at: newSchema.createdAt,
          updated_at: newSchema.updatedAt,
          created_by: newSchema.createdBy,
        });
      } catch (err) {
        console.warn('[CustomSchemaService] Remote insert failed, stored locally:', err);
      }
    }

    localSchemas.push(newSchema);
    if (!db.customSchemas) db.customSchemas = [];
    db.customSchemas.push(newSchema);
    db.save();

    await emit('schema.created' as any, { storeId, schemaId: newSchema.id, slug: newSchema.slug });

    return newSchema;
  }

  /**
   * Update a custom schema's metadata or fields.
   */
  public static async updateSchema(
    storeId: string,
    schemaIdOrSlug: string,
    updates: Partial<Pick<CustomSchema, 'name' | 'description' | 'icon' | 'fields'>>
  ): Promise<CustomSchema> {
    const schema = await this.getSchema(storeId, schemaIdOrSlug);
    if (!schema) throw new Error(`Schema "${schemaIdOrSlug}" not found in store "${storeId}".`);

    if (updates.fields) {
      const validation = this.validateSchema({
        name: updates.name || schema.name,
        slug: schema.slug,
        fields: updates.fields,
      });
      if (!validation.valid) {
        throw new Error(`Schema validation failed: ${validation.errors.join(', ')}`);
      }
    }

    const updated: CustomSchema = { ...schema, ...updates, updatedAt: new Date().toISOString() };

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('custom_schemas')
          .update({
            name: updated.name,
            description: updated.description,
            icon: updated.icon,
            fields: updated.fields,
            updated_at: updated.updatedAt,
          })
          .eq('id', schema.id)
          .eq('store_id', storeId);
      } catch (err) {
        console.warn('[CustomSchemaService] Remote update failed:', err);
      }
    }

    const idx = localSchemas.findIndex((s) => s.id === schema.id);
    if (idx !== -1) localSchemas[idx] = updated;

    if (!db.customSchemas) db.customSchemas = [];
    const dbIdx = db.customSchemas.findIndex((s) => s.id === schema.id);
    if (dbIdx !== -1) db.customSchemas[dbIdx] = updated;
    db.save();

    await emit('schema.updated' as any, { storeId, schemaId: schema.id, slug: schema.slug });

    return updated;
  }

  /**
   * Delete a custom schema and all its records.
   */
  public static async deleteSchema(storeId: string, schemaIdOrSlug: string): Promise<void> {
    const schema = await this.getSchema(storeId, schemaIdOrSlug);
    if (!schema) throw new Error(`Schema "${schemaIdOrSlug}" not found.`);
    if (schema.isSystem) throw new Error('System schemas cannot be deleted.');

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('custom_records')
          .delete()
          .eq('schema_id', schema.id)
          .eq('store_id', storeId);
        await supabaseAdmin
          .from('custom_schemas')
          .delete()
          .eq('id', schema.id)
          .eq('store_id', storeId);
      } catch (err) {
        console.warn('[CustomSchemaService] Remote delete failed:', err);
      }
    }

    // Local cleanup
    const si = localSchemas.findIndex((s) => s.id === schema.id);
    if (si !== -1) localSchemas.splice(si, 1);

    if (db.customSchemas) {
      db.customSchemas = db.customSchemas.filter((s) => s.id !== schema.id);
    }
    if (db.contentEntries) {
      db.contentEntries = db.contentEntries.filter((r) => r.schemaId !== schema.id);
    }
    db.save();

    const rIdx = localRecords.filter((r) => r.schemaId === schema.id).map((_, i) => i);
    rIdx.reverse().forEach((i) => localRecords.splice(i, 1));

    await emit('schema.deleted' as any, { storeId, schemaId: schema.id, slug: schema.slug });
  }

  // ---------------------------------------------------------------------------
  // 6. RECORD / CONTENT ENTRY CRUD
  // ---------------------------------------------------------------------------

  /**
   * List records for a schema.
   */
  public static async listRecords(
    storeId: string,
    schemaId: string,
    publishedOnly: boolean = false
  ): Promise<CustomRecord[]> {
    if (isSupabaseConfigured()) {
      try {
        let query = supabaseAdmin
          .from('custom_records')
          .select('*')
          .eq('store_id', storeId)
          .eq('schema_id', schemaId);

        if (publishedOnly) {
          query = query.eq('published', true);
        }

        const { data, error } = await query.order('sort_order', { ascending: true });
        if (!error && data) {
          return data.map(this.mapDbRecord);
        }
      } catch (err) {
        console.warn('[CustomSchemaService] Remote records fetch failed:', err);
      }
    }

    if (!db.contentEntries) db.contentEntries = [];
    const combined = [...localRecords, ...db.contentEntries];
    const unique = new Map<string, CustomRecord>();
    for (const r of combined) {
      if (r.storeId === storeId && r.schemaId === schemaId && (!publishedOnly || r.published)) {
        unique.set(r.id, r);
      }
    }
    return Array.from(unique.values());
  }

  /**
   * Get a single record by ID or slug.
   */
  public static async getRecord(
    storeId: string,
    schemaId: string,
    recordIdOrSlug: string
  ): Promise<CustomRecord | null> {
    const records = await this.listRecords(storeId, schemaId);
    return records.find((r) => r.id === recordIdOrSlug || r.slug === recordIdOrSlug) || null;
  }

  /**
   * Insert a new record into a custom schema.
   */
  public static async createRecord(
    storeId: string,
    schemaId: string,
    data: Record<string, any>,
    slug?: string,
    published: boolean = true,
    createdBy: string = 'seller'
  ): Promise<CustomRecord> {
    const schema = await this.getSchema(storeId, schemaId);
    if (!schema) {
      throw new Error(`Schema "${schemaId}" does not exist in store "${storeId}".`);
    }

    const validation = this.validateRecordData(schema, data);
    if (!validation.valid) {
      throw new Error(`Record validation failed: ${validation.errors.join(', ')}`);
    }

    const newRecord: CustomRecord = {
      id: `rec_${schema.slug}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      storeId,
      schemaId: schema.id,
      slug: slug || data.slug || `${schema.slug}-${Date.now()}`,
      data,
      published,
      sortOrder:
        typeof data.sortOrder === 'number'
          ? data.sortOrder
          : localRecords.filter((r) => r.schemaId === schema.id).length,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy,
    };

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin.from('custom_records').insert({
          id: newRecord.id,
          store_id: storeId,
          schema_id: newRecord.schemaId,
          slug: newRecord.slug,
          data: newRecord.data,
          published: newRecord.published,
          sort_order: newRecord.sortOrder,
          created_at: newRecord.createdAt,
          updated_at: newRecord.updatedAt,
          created_by: newRecord.createdBy,
        });
      } catch (err) {
        console.warn('[CustomSchemaService] Remote record insert failed:', err);
      }
    }

    localRecords.push(newRecord);
    if (!db.contentEntries) db.contentEntries = [];
    db.contentEntries.push(newRecord);
    db.save();

    await emit('record.created' as any, {
      storeId,
      schemaId: schema.id,
      recordId: newRecord.id,
      slug: newRecord.slug,
    });

    return newRecord;
  }

  /**
   * Update a custom record.
   */
  public static async updateRecord(
    storeId: string,
    schemaId: string,
    recordId: string,
    updates: { slug?: string; data?: Record<string, any>; published?: boolean; sortOrder?: number }
  ): Promise<CustomRecord> {
    const records = await this.listRecords(storeId, schemaId);
    const record = records.find((r) => r.id === recordId || r.slug === recordId);
    if (!record) throw new Error(`Record "${recordId}" not found.`);

    if (updates.data) {
      const schema = await this.getSchema(storeId, schemaId);
      if (schema) {
        const v = this.validateRecordData(schema, { ...record.data, ...updates.data });
        if (!v.valid) throw new Error(`Record validation failed: ${v.errors.join(', ')}`);
      }
    }

    const updated: CustomRecord = {
      ...record,
      ...updates,
      data: updates.data ? { ...record.data, ...updates.data } : record.data,
      updatedAt: new Date().toISOString(),
    };

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('custom_records')
          .update({
            slug: updated.slug,
            data: updated.data,
            published: updated.published,
            sort_order: updated.sortOrder,
            updated_at: updated.updatedAt,
          })
          .eq('id', record.id)
          .eq('store_id', storeId);
      } catch (err) {
        console.warn('[CustomSchemaService] Remote record update failed:', err);
      }
    }

    const idx = localRecords.findIndex((r) => r.id === record.id);
    if (idx !== -1) localRecords[idx] = updated;

    if (!db.contentEntries) db.contentEntries = [];
    const dbIdx = db.contentEntries.findIndex((r) => r.id === record.id);
    if (dbIdx !== -1) db.contentEntries[dbIdx] = updated;
    db.save();

    await emit('record.updated' as any, {
      storeId,
      schemaId,
      recordId: record.id,
      slug: updated.slug,
    });

    return updated;
  }

  /**
   * Delete a custom record.
   */
  public static async deleteRecord(storeId: string, recordId: string): Promise<void> {
    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('custom_records')
          .delete()
          .eq('id', recordId)
          .eq('store_id', storeId);
      } catch (err) {
        console.warn('[CustomSchemaService] Remote record delete failed:', err);
      }
    }

    const idx = localRecords.findIndex((r) => r.id === recordId && r.storeId === storeId);
    if (idx !== -1) localRecords.splice(idx, 1);

    if (db.contentEntries) {
      db.contentEntries = db.contentEntries.filter((r) => r.id !== recordId);
      db.save();
    }

    await emit('record.deleted' as any, { storeId, recordId });
  }

  // ---------------------------------------------------------------------------
  // 7. CONTENT ENTRY SYNONYMS (FLOW 17 COMPATIBILITY)
  // ---------------------------------------------------------------------------

  public static listEntries = CustomSchemaService.listRecords;
  public static getEntry = CustomSchemaService.getRecord;
  public static createEntry = CustomSchemaService.createRecord;
  public static updateEntry = CustomSchemaService.updateRecord;
  public static deleteEntry = CustomSchemaService.deleteRecord;

  // ---------------------------------------------------------------------------
  // 8. DB ROW MAPPERS
  // ---------------------------------------------------------------------------

  private static mapDbSchema(row: any): CustomSchema {
    return {
      id: row.id,
      storeId: row.store_id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      icon: row.icon,
      fields: row.fields || [],
      isSystem: row.is_system,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      createdBy: row.created_by,
    };
  }

  private static mapDbRecord(row: any): CustomRecord {
    return {
      id: row.id,
      storeId: row.store_id,
      schemaId: row.schema_id,
      slug: row.slug,
      data: row.data || {},
      published: row.published,
      sortOrder: row.sort_order,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      createdBy: row.created_by,
    };
  }
}
