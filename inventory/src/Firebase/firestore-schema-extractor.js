import {
  collection,
  getDocs,
  getFirestore,
  doc,
  getDoc,
} from "firebase/firestore";
import { db } from "./firebase";

class FirestoreSchemaExtractor {
  constructor() {
    this.db = db;
    this.schema = {};
    this.maxDocumentsToSample = 3;
  }

  async extractSchema() {
    console.log("🔍 Extracting Firestore schema...");

    try {
      // Get all collections - you need to specify your known collections
      const collections = await this.getCollections();
      console.log(`📁 Found ${collections.length} collections:`, collections);

      // Analyze each collection
      for (const collectionName of collections) {
        console.log(`\n📊 Analyzing collection: ${collectionName}`);
        this.schema[collectionName] = {
          type: "collection",
          documentCount: 0,
          fields: {},
          sampleDocuments: [],
          subcollections: [],
          fieldStatistics: {},
        };

        // Get documents in collection
        const documents = await this.getDocuments(collectionName);
        this.schema[collectionName].documentCount = documents.length;

        if (documents.length > 0) {
          // Sample documents to infer schema
          const sampleDocs = documents.slice(0, this.maxDocumentsToSample);
          this.schema[collectionName].sampleDocuments = sampleDocs;

          // Analyze fields from sample documents
          const fieldAnalysis = this.analyzeFields(sampleDocs);
          this.schema[collectionName].fields = fieldAnalysis;

          // Generate field statistics
          this.schema[collectionName].fieldStatistics =
            this.generateFieldStatistics(fieldAnalysis);
        }
      }

      console.log("\n✅ Schema extraction complete!");
      return this.schema;
    } catch (error) {
      console.error("❌ Error extracting schema:", error);
      throw error;
    }
  }

  async getCollections() {
    // List of collections based on your app structure
    const knownCollections = [
      "users",
      "products",
      "orders",
      "customers",
      "inventory",
      "categories",
      "settings",
      "logs",
      "transactions",
      "approvals",
      "notifications",
    ];

    // Check which collections exist
    const existingCollections = [];

    for (const colName of knownCollections) {
      try {
        const querySnapshot = await getDocs(collection(this.db, colName));
        if (querySnapshot.size > 0) {
          existingCollections.push(colName);
        } else {
          // Try with limit to check existence
          const exists = await this.collectionExists(colName);
          if (exists) {
            existingCollections.push(colName);
          }
        }
      } catch (error) {
        console.log(
          `⚠️ Could not access collection: ${colName} - ${error.message}`
        );
      }
    }

    return existingCollections;
  }

  async collectionExists(collectionName) {
    try {
      // Try to get one document to see if collection exists
      const querySnapshot = await getDocs(collection(this.db, collectionName));
      return true;
    } catch (error) {
      // Collection might not exist or have permission issues
      return false;
    }
  }

  async getDocuments(collectionName) {
    try {
      const querySnapshot = await getDocs(collection(this.db, collectionName));
      return querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        _ref: doc.ref.path,
      }));
    } catch (error) {
      console.error(`Error getting documents from ${collectionName}:`, error);
      return [];
    }
  }

  analyzeFields(documents) {
    const fieldTypes = {};

    if (!documents || documents.length === 0) {
      return fieldTypes;
    }

    documents.forEach((doc) => {
      Object.entries(doc).forEach(([field, value]) => {
        if (field === "id" || field === "_ref") return;

        if (!fieldTypes[field]) {
          fieldTypes[field] = {
            type: this.inferType(value),
            nullable: false,
            examples: [],
            count: 0,
            possibleValues: new Set(),
          };
        }

        fieldTypes[field].count++;

        // Add example value (limit to 3)
        if (fieldTypes[field].examples.length < 3) {
          fieldTypes[field].examples.push(value);
        }

        // Add to possible values for enum detection
        if (value !== null && value !== undefined) {
          fieldTypes[field].possibleValues.add(value.toString().slice(0, 50));
        }

        // Check if field can be null/undefined
        if (value === null || value === undefined) {
          fieldTypes[field].nullable = true;
        }
      });
    });

    // Convert Set to Array and clean up
    Object.keys(fieldTypes).forEach((field) => {
      if (fieldTypes[field].possibleValues) {
        fieldTypes[field].possibleValues = Array.from(
          fieldTypes[field].possibleValues
        );
        // If too many unique values, truncate
        if (fieldTypes[field].possibleValues.length > 10) {
          fieldTypes[field].possibleValues = fieldTypes[
            field
          ].possibleValues.slice(0, 10);
          fieldTypes[field].possibleValues.push("...");
        }
      }
    });

    return fieldTypes;
  }

  inferType(value) {
    if (value === null) return "null";
    if (value === undefined) return "undefined";

    const type = typeof value;

    if (type === "object") {
      if (Array.isArray(value)) {
        if (value.length > 0) {
          const elementType = this.inferType(value[0]);
          return `array<${elementType}>`;
        }
        return "array";
      }

      // Check for Firestore Timestamp
      if (value.seconds !== undefined && value.nanoseconds !== undefined) {
        return "timestamp";
      }

      // Check for Firestore GeoPoint
      if (value.latitude !== undefined && value.longitude !== undefined) {
        return "geopoint";
      }

      // Check for Firestore DocumentReference
      if (value.path && (value.firestore || value.type === "document")) {
        return "reference";
      }

      // Complex object - analyze nested structure
      const nestedFields = Object.keys(value);
      if (nestedFields.length > 0) {
        const nestedTypes = nestedFields
          .map((field) => `${field}:${this.inferType(value[field])}`)
          .join(", ");
        return `object{${nestedTypes}}`;
      }
      return "object";
    }

    return type;
  }

  generateFieldStatistics(fields) {
    const stats = {
      totalFields: Object.keys(fields).length,
      fieldTypes: {},
      requiredFields: 0,
      optionalFields: 0,
    };

    Object.values(fields).forEach((field) => {
      // Count field types
      const type = field.type;
      stats.fieldTypes[type] = (stats.fieldTypes[type] || 0) + 1;

      // Count required/optional
      if (field.nullable) {
        stats.optionalFields++;
      } else {
        stats.requiredFields++;
      }
    });

    return stats;
  }

  generateSummary() {
    const summary = {
      totalCollections: Object.keys(this.schema).length,
      totalDocuments: 0,
      totalFields: 0,
      collections: {},
    };

    Object.entries(this.schema).forEach(([collectionName, data]) => {
      summary.totalDocuments += data.documentCount;
      summary.totalFields += Object.keys(data.fields).length;

      summary.collections[collectionName] = {
        documents: data.documentCount,
        fields: Object.keys(data.fields).length,
        fieldTypes: data.fieldStatistics.fieldTypes || {},
      };
    });

    return summary;
  }

  generateMermaidDiagram() {
    let mermaid = "```mermaid\nerDiagram\n";

    Object.entries(this.schema).forEach(([collectionName, collectionData]) => {
      // Create entity for collection
      mermaid += `  ${collectionName} {\n`;

      // Add field ID first if it exists
      mermaid += `    string id PK\n`;

      // Add other fields
      Object.entries(collectionData.fields).forEach(([field, fieldData]) => {
        if (field === "id") return;

        const type = fieldData.type.startsWith("array")
          ? "array"
          : fieldData.type;
        const required = fieldData.nullable ? "" : " NN";
        mermaid += `    ${type} ${field}${required}\n`;
      });

      mermaid += "  }\n\n";
    });

    // Add relationships (you might need to customize this based on your actual relationships)
    mermaid += "  ' Relationships\n";
    mermaid += "  users ||--o{ orders : places\n";
    mermaid += "  products ||--o{ orders : includes\n";
    mermaid += "  customers ||--o{ orders : makes\n";
    mermaid += "  users ||--o{ transactions : performs\n";

    mermaid += "```";
    return mermaid;
  }

  generateMarkdownReport() {
    let markdown = `# Firestore Database Schema Report\n\n`;
    markdown += `*Generated on: ${new Date().toLocaleString()}*\n\n`;

    const summary = this.generateSummary();
    markdown += `## 📊 Summary\n\n`;
    markdown += `| Metric | Value |\n`;
    markdown += `|--------|-------|\n`;
    markdown += `| Collections | ${summary.totalCollections} |\n`;
    markdown += `| Documents | ${summary.totalDocuments} |\n`;
    markdown += `| Fields | ${summary.totalFields} |\n\n`;

    markdown += `## 📁 Collections\n\n`;

    Object.entries(this.schema).forEach(([collectionName, data]) => {
      markdown += `### ${collectionName}\n\n`;
      markdown += `**Documents:** ${data.documentCount}\n\n`;

      if (Object.keys(data.fields).length > 0) {
        markdown += `#### Fields\n\n`;
        markdown += `| Field | Type | Required | Sample Values |\n`;
        markdown += `|-------|------|----------|---------------|\n`;

        Object.entries(data.fields).forEach(([field, fieldData]) => {
          const samples = fieldData.examples
            .map((ex) => {
              if (ex === null) return "null";
              if (ex === undefined) return "undefined";
              if (typeof ex === "object")
                return JSON.stringify(ex).slice(0, 30) + "...";
              return String(ex).slice(0, 30);
            })
            .join(", ");

          markdown += `| ${field} | ${fieldData.type} | ${
            fieldData.nullable ? "Optional" : "Required"
          } | ${samples} |\n`;
        });
      } else {
        markdown += `*No fields found in sample documents*\n`;
      }

      markdown += `\n---\n\n`;
    });

    markdown += `## 🔗 Entity Relationship Diagram\n\n`;
    markdown += this.generateMermaidDiagram();

    return markdown;
  }

  exportToJSON() {
    return {
      schema: this.schema,
      summary: this.generateSummary(),
      generatedAt: new Date().toISOString(),
      appInfo: {
        name: "Inventory Management System",
        collections: Object.keys(this.schema),
      },
    };
  }
}

// Create a singleton instance
let schemaExtractorInstance = null;

export function getSchemaExtractor() {
  if (!schemaExtractorInstance) {
    schemaExtractorInstance = new FirestoreSchemaExtractor();
  }
  return schemaExtractorInstance;
}

export default FirestoreSchemaExtractor;
