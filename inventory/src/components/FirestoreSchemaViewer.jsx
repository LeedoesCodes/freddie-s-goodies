import React, { useState, useEffect, useRef, useContext } from "react";
import { getSchemaExtractor } from "../Firebase/firestore-schema-extractor";
import mermaid from "mermaid";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faDatabase,
  faTable,
  faFileCirclePlus,
  faFileExport,
  faRefresh,
  faSearch,
  faCopy,
  faChartBar,
  faInfoCircle,
  faDownload,
  faTimes,
  faFileCode,
  faFileLines,
  faDiagramProject,
  faCircleInfo,
  faEye,
  faEyeSlash,
  faClipboardCheck,
  faKey,
  faLink,
  faCalendar,
  faMapMarker,
  faList,
  faHashtag,
  faCheck,
  faXmark,
  faExpand,
  faCompress,
  faPalette,
  faArrowsAltH,
  faEyeDropper,
  faFileExcel,
  faFileCsv,
  faFileAlt,
  faTableCells,
  faColumns,
} from "@fortawesome/free-solid-svg-icons";
import { SidebarContext } from "../context/SidebarContext.jsx";

import "../styles/firestore-schema-viewer.scss";

const FirestoreSchemaViewer = () => {
  const { isCollapsed } = useContext(SidebarContext);
  const [schema, setSchema] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("collections");
  const [searchTerm, setSearchTerm] = useState("");
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [mermaidCode, setMermaidCode] = useState("");
  const [markdownReport, setMarkdownReport] = useState("");
  const [copiedText, setCopiedText] = useState("");
  const [expandedCollections, setExpandedCollections] = useState({});
  const [mermaidRendered, setMermaidRendered] = useState(false);
  const [diagramTheme, setDiagramTheme] = useState("default");
  const [diagramLayout, setDiagramLayout] = useState("TB");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [simplifyMermaid, setSimplifyMermaid] = useState(true);
  const [exportingExcel, setExportingExcel] = useState(false);

  const extractor = getSchemaExtractor();
  const copyTimeoutRef = useRef(null);
  const mermaidContainerRef = useRef(null);

  useEffect(() => {
    // Initialize Mermaid
    mermaid.initialize({
      startOnLoad: false,
      theme: diagramTheme,
      er: {
        diagramPadding: 20,
        layoutDirection: diagramLayout,
      },
    });

    loadSchema();

    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (mermaidCode && activeTab === "diagram" && !mermaidRendered) {
      setTimeout(() => renderMermaidDiagram(), 100);
    }
  }, [mermaidCode, activeTab, diagramTheme, diagramLayout, simplifyMermaid]);

  const loadSchema = async () => {
    setLoading(true);
    setError(null);
    setMermaidRendered(false);

    try {
      const extractedSchema = await extractor.extractSchema();
      setSchema(extractedSchema);

      const summaryData = extractor.generateSummary();
      setSummary(summaryData);

      const mermaid = extractor.generateMermaidDiagram();
      setMermaidCode(mermaid);

      const markdown = extractor.generateMarkdownReport();
      setMarkdownReport(markdown);

      // Auto-expand all collections initially
      const expanded = {};
      Object.keys(extractedSchema).forEach((col) => {
        expanded[col] = true;
      });
      setExpandedCollections(expanded);
    } catch (err) {
      setError(err.message || "Failed to extract schema");
      console.error("Schema extraction error:", err);
    } finally {
      setLoading(false);
    }
  };

  const cleanMermaidCode = (code) => {
    let cleanCode = code.replace(/```mermaid\n/, "").replace(/\n```$/, "");

    if (simplifyMermaid) {
      // FIX: Replace complex object types with simple types
      cleanCode = cleanCode.replace(/object\{[^}]*\}/g, "object");
      cleanCode = cleanCode.replace(/array<[^>]*>/g, "array");

      // FIX: Remove any nested braces that cause issues
      const lines = cleanCode.split("\n");
      const cleanedLines = lines.map((line) => {
        // If line contains nested braces, simplify it
        if (
          line.includes("{") &&
          line.includes("}") &&
          line.indexOf("{") < line.lastIndexOf("}")
        ) {
          // Count braces to check for nesting
          const openBraces = (line.match(/\{/g) || []).length;
          const closeBraces = (line.match(/\}/g) || []).length;

          if (openBraces > 1 || closeBraces > 1) {
            // This line has nested braces - simplify it
            const parts = line.split(" ");
            if (parts.length >= 2) {
              const fieldType = parts[0];
              const fieldName = parts[1];
              const modifiers = parts.slice(2).join(" ");

              // Replace complex type with simplified version
              let simpleType = fieldType;
              if (fieldType.includes("object")) simpleType = "object";
              if (fieldType.includes("array")) simpleType = "array";

              return `${simpleType} ${fieldName} ${modifiers}`.trim();
            }
          }
        }
        return line;
      });

      cleanCode = cleanedLines.join("\n");

      // FIX: Remove the problematic "... +X more fields" lines entirely
      const entities = cleanCode.split(/\n\s*\n/);
      const cleanedEntities = entities.map((entity) => {
        const lines = entity.split("\n");
        const filteredLines = lines.filter(
          (line) => !line.includes("... +") && !line.includes("more fields")
        );
        return filteredLines.join("\n");
      });

      cleanCode = cleanedEntities.join("\n\n");

      // FIX: Also remove any empty entities that might have been created
      cleanCode = cleanCode.replace(/\{\s*\}/g, "{\n    string id PK\n  }");

      // FIX: Ensure each entity block ends properly
      cleanCode = cleanCode.replace(/\n\s*\n/g, "\n\n");
    }

    return cleanCode;
  };

  const renderMermaidDiagram = () => {
    if (!mermaidContainerRef.current || !mermaidCode) return;

    try {
      // Clean the mermaid code
      const cleanCode = cleanMermaidCode(mermaidCode);

      // For debugging
      console.log("Cleaned Mermaid Code:", cleanCode);

      // Clear container
      mermaidContainerRef.current.innerHTML = "";

      // Create a temporary div for mermaid to render into
      const tempDiv = document.createElement("div");
      tempDiv.className = "mermaid";
      tempDiv.innerHTML = cleanCode;

      // Render the diagram
      mermaid
        .run({
          nodes: [tempDiv],
          suppressErrors: false,
        })
        .then(() => {
          mermaidContainerRef.current.innerHTML = tempDiv.innerHTML;
          setMermaidRendered(true);
        })
        .catch((err) => {
          console.error("Mermaid rendering error:", err);
          // Show detailed error
          mermaidContainerRef.current.innerHTML = `
          <div class="mermaid-error">
            <h4>Failed to render diagram</h4>
            <div class="error-details">
              <p><strong>Error:</strong> ${err.message}</p>
              <div class="error-actions">
                <button class="btn btn-small" onclick="this.closest('.mermaid-error').querySelector('.debug-info').style.display='block'">
                  Show Debug Info
                </button>
                <button class="btn btn-small" onclick="window.location.reload()">
                  Refresh Page
                </button>
                <label class="toggle-simplify">
                  <input type="checkbox" ${simplifyMermaid ? "checked" : ""} 
                         onchange="window.dispatchEvent(new CustomEvent('toggleSimplify', {detail: this.checked}))" />
                  Simplify Diagram
                </label>
              </div>
              <div class="debug-info" style="display: none;">
                <h5>Problematic Mermaid Code:</h5>
                <pre>${cleanCode}</pre>
              </div>
            </div>
          </div>
        `;

          // Add event listener for the toggle
          mermaidContainerRef.current
            .querySelector('input[type="checkbox"]')
            ?.addEventListener("change", (e) => {
              setSimplifyMermaid(e.target.checked);
            });
        });
    } catch (err) {
      console.error("Error rendering Mermaid diagram:", err);
      mermaidContainerRef.current.innerHTML = `
        <div class="mermaid-error">
          <h4>Diagram Rendering Error</h4>
          <p>${err.message}</p>
          <button class="btn btn-small" onclick="window.location.reload()">
            Refresh Page
          </button>
        </div>
      `;
    }
  };

  // NEW: Excel Export Functions
  const exportToExcel = (format = "xlsx") => {
    if (!schema) return;

    setExportingExcel(true);

    try {
      // Create workbook
      const wb = XLSX.utils.book_new();
      wb.Props = {
        Title: "Firestore Database Schema",
        Subject: "Database Schema Export",
        Author: "Firestore Schema Viewer",
        CreatedDate: new Date(),
      };

      // 1. Summary Sheet
      const summaryData = [
        ["FIREBASE FIRESTORE DATABASE SCHEMA"],
        ["Generated on:", new Date().toLocaleString()],
        [],
        ["SUMMARY"],
        ["Total Collections", Object.keys(schema).length],
        ["Total Documents", summary?.totalDocuments || 0],
        ["Total Fields", summary?.totalFields || 0],
        [],
        ["COLLECTIONS OVERVIEW"],
      ];

      Object.entries(schema).forEach(([collectionName, data]) => {
        summaryData.push([
          collectionName,
          data.documentCount,
          Object.keys(data.fields).length,
          data.fieldStatistics?.requiredFields || 0,
          data.fieldStatistics?.optionalFields || 0,
        ]);
      });

      const summaryWs = XLSX.utils.aoa_to_sheet(summaryData);
      XLSX.utils.book_append_sheet(wb, summaryWs, "Summary");

      // 2. Field Details Sheet (All fields combined)
      const fieldDetailsData = [
        [
          "Collection",
          "Field Name",
          "Data Type",
          "Required",
          "Sample Values",
          "Field Count",
          "Examples",
        ],
      ];

      Object.entries(schema).forEach(([collectionName, data]) => {
        Object.entries(data.fields).forEach(([fieldName, fieldData]) => {
          const examples = fieldData.examples
            .map((ex) => {
              if (ex === null) return "null";
              if (ex === undefined) return "undefined";
              if (typeof ex === "object")
                return JSON.stringify(ex).slice(0, 100) + "...";
              return String(ex).slice(0, 100);
            })
            .join("; ");

          fieldDetailsData.push([
            collectionName,
            fieldName,
            fieldData.type,
            fieldData.nullable ? "Optional" : "Required",
            fieldData.count,
            examples,
          ]);
        });
      });

      const fieldDetailsWs = XLSX.utils.aoa_to_sheet(fieldDetailsData);
      XLSX.utils.book_append_sheet(wb, fieldDetailsWs, "All Fields");

      // 3. Individual Collection Sheets
      Object.entries(schema).forEach(([collectionName, data]) => {
        const collectionData = [
          [`${collectionName.toUpperCase()} - FIELD SCHEMA`],
          ["Documents:", data.documentCount],
          ["Total Fields:", Object.keys(data.fields).length],
          [],
          ["FIELD DETAILS"],
          [
            "Field Name",
            "Data Type",
            "Required",
            "Field Count",
            "Sample Values",
            "Examples",
          ],
        ];

        Object.entries(data.fields).forEach(([fieldName, fieldData]) => {
          const examples = fieldData.examples
            .map((ex) => {
              if (ex === null) return "null";
              if (ex === undefined) return "undefined";
              if (typeof ex === "object")
                return JSON.stringify(ex).slice(0, 100) + "...";
              return String(ex).slice(0, 100);
            })
            .join("; ");

          collectionData.push([
            fieldName,
            fieldData.type,
            fieldData.nullable ? "Optional" : "Required",
            fieldData.count,
            examples,
          ]);
        });

        const collectionWs = XLSX.utils.aoa_to_sheet(collectionData);
        XLSX.utils.book_append_sheet(
          wb,
          collectionWs,
          collectionName.slice(0, 31)
        ); // Excel sheet names max 31 chars
      });

      // 4. Statistics Sheet
      const statsData = [
        ["FIELD TYPE DISTRIBUTION"],
        ["Data Type", "Count", "Percentage"],
      ];

      const typeDistribution = {};
      let totalFields = 0;

      Object.values(schema).forEach((collection) => {
        Object.values(collection.fields).forEach((field) => {
          const type = field.type;
          typeDistribution[type] = (typeDistribution[type] || 0) + 1;
          totalFields++;
        });
      });

      Object.entries(typeDistribution).forEach(([type, count]) => {
        const percentage = ((count / totalFields) * 100).toFixed(2);
        statsData.push([type, count, `${percentage}%`]);
      });

      const statsWs = XLSX.utils.aoa_to_sheet(statsData);
      XLSX.utils.book_append_sheet(wb, statsWs, "Statistics");

      // 5. Relationship Sheet
      const relationshipData = [
        ["ENTITY RELATIONSHIPS"],
        ["From", "To", "Relationship", "Type", "Description"],
      ];

      // Add detected relationships
      Object.entries(schema).forEach(([collectionName, data]) => {
        Object.entries(data.fields).forEach(([fieldName, fieldData]) => {
          if (
            fieldData.type === "reference" &&
            fieldData.examples &&
            fieldData.examples.length > 0
          ) {
            const example = fieldData.examples[0];
            if (typeof example === "string") {
              const parts = example.split("/");
              if (parts.length >= 2 && schema[parts[0]]) {
                relationshipData.push([
                  collectionName,
                  parts[0],
                  "Reference",
                  "One-to-Many",
                  `Field "${fieldName}" references ${parts[0]} collection`,
                ]);
              }
            }
          }
        });
      });

      // Add common relationships
      const collections = Object.keys(schema);
      if (collections.includes("users") && collections.includes("orders")) {
        relationshipData.push([
          "users",
          "orders",
          "Places",
          "One-to-Many",
          "User places orders",
        ]);
      }
      if (collections.includes("products") && collections.includes("orders")) {
        relationshipData.push([
          "products",
          "orders",
          "Includes",
          "One-to-Many",
          "Order includes products",
        ]);
      }
      if (collections.includes("customers") && collections.includes("orders")) {
        relationshipData.push([
          "customers",
          "orders",
          "Makes",
          "One-to-Many",
          "Customer makes orders",
        ]);
      }

      const relationshipWs = XLSX.utils.aoa_to_sheet(relationshipData);
      XLSX.utils.book_append_sheet(wb, relationshipWs, "Relationships");

      // Generate filename
      const timestamp = new Date().toISOString().split("T")[0];
      const filename = `firestore-schema-${timestamp}.${format}`;

      // Export based on format
      let blob;
      if (format === "csv") {
        // Export only the All Fields sheet as CSV
        const csv = XLSX.utils.sheet_to_csv(fieldDetailsWs);
        blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      } else {
        // Export full Excel workbook
        const excelBuffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
        blob = new Blob([excelBuffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });
      }

      // Download the file
      saveAs(blob, filename);

      setExportDialogOpen(false);
    } catch (err) {
      console.error("Error exporting to Excel:", err);
      alert("Error exporting to Excel: " + err.message);
    } finally {
      setExportingExcel(false);
    }
  };

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedText(label);

      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }

      copyTimeoutRef.current = setTimeout(() => {
        setCopiedText("");
      }, 2000);
    });
  };

  const exportSchema = (format) => {
    if (!schema) return;

    // Handle Excel/CSV exports
    if (format === "excel" || format === "csv") {
      exportToExcel(format === "csv" ? "csv" : "xlsx");
      return;
    }

    // Handle other formats
    let dataStr, mimeType, filename;

    switch (format) {
      case "json":
        const jsonData = extractor.exportToJSON();
        dataStr = JSON.stringify(jsonData, null, 2);
        mimeType = "application/json";
        filename = `firestore-schema-${
          new Date().toISOString().split("T")[0]
        }.json`;
        break;

      case "markdown":
        dataStr = markdownReport;
        mimeType = "text/markdown";
        filename = `firestore-schema-${
          new Date().toISOString().split("T")[0]
        }.md`;
        break;

      case "mermaid":
        dataStr = mermaidCode;
        mimeType = "text/plain";
        filename = `firestore-erd-${
          new Date().toISOString().split("T")[0]
        }.mmd`;
        break;
    }

    const dataUri =
      "data:" + mimeType + ";charset=utf-8," + encodeURIComponent(dataStr);
    const linkElement = document.createElement("a");
    linkElement.setAttribute("href", dataUri);
    linkElement.setAttribute("download", filename);
    document.body.appendChild(linkElement);
    linkElement.click();
    document.body.removeChild(linkElement);

    setExportDialogOpen(false);
  };

  const getTypeIcon = (type) => {
    const typeMap = {
      string: { icon: faHashtag, color: "#4caf50" },
      number: { icon: faHashtag, color: "#2196f6" },
      boolean: { icon: faCheck, color: "#ff9800" },
      timestamp: { icon: faCalendar, color: "#9c27b0" },
      array: { icon: faList, color: "#f44336" },
      object: { icon: faFileCode, color: "#795548" },
      reference: { icon: faLink, color: "#607d8b" },
      geopoint: { icon: faMapMarker, color: "#00bcd4" },
      null: { icon: faXmark, color: "#9e9e9e" },
      undefined: { icon: faXmark, color: "#9e9e9e" },
    };

    const baseType = type.split("<")[0].split("{")[0];
    return typeMap[baseType] || { icon: faCircleInfo, color: "#673ab7" };
  };

  const toggleCollection = (collectionName) => {
    setExpandedCollections((prev) => ({
      ...prev,
      [collectionName]: !prev[collectionName],
    }));
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  const changeDiagramTheme = (theme) => {
    setDiagramTheme(theme);
    mermaid.initialize({
      ...mermaid.defaultConfig,
      theme: theme,
      er: {
        diagramPadding: 20,
        layoutDirection: diagramLayout,
      },
    });
    setMermaidRendered(false);
  };

  const changeDiagramLayout = (layout) => {
    setDiagramLayout(layout);
    mermaid.initialize({
      ...mermaid.defaultConfig,
      theme: diagramTheme,
      er: {
        diagramPadding: 20,
        layoutDirection: layout,
      },
    });
    setMermaidRendered(false);
  };

  const toggleSimplifyMermaid = () => {
    setSimplifyMermaid(!simplifyMermaid);
    setMermaidRendered(false);
  };

  const filteredCollections = schema
    ? Object.entries(schema).filter(([collectionName]) =>
        collectionName.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : [];

  if (loading) {
    return (
      <div
        className={`firestore-schema-viewer ${
          isCollapsed ? "sidebar-collapsed" : ""
        }`}
      >
        <div className="loading-container">
          <div className="loading-spinner">
            <FontAwesomeIcon icon={faRefresh} spin />
          </div>
          <h2>Extracting Firestore Schema...</h2>
          <p>Analyzing collections and documents</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className={`firestore-schema-viewer ${
          isCollapsed ? "sidebar-collapsed" : ""
        }`}
      >
        <div className="error-container">
          <div className="error-icon">
            <FontAwesomeIcon icon={faCircleInfo} />
          </div>
          <h3>Error Extracting Schema</h3>
          <p className="error-message">{error}</p>
          <button className="btn btn-primary" onClick={loadSchema}>
            <FontAwesomeIcon icon={faRefresh} /> Retry
          </button>
        </div>
      </div>
    );
  }

  if (!schema) {
    return (
      <div
        className={`firestore-schema-viewer ${
          isCollapsed ? "sidebar-collapsed" : ""
        }`}
      >
        <div className="welcome-container">
          <div className="welcome-icon">
            <FontAwesomeIcon icon={faDatabase} />
          </div>
          <h1>Firestore Database Schema</h1>
          <p className="welcome-subtitle">
            Extract and visualize your Firestore database structure
          </p>
          <button className="btn btn-primary btn-large" onClick={loadSchema}>
            <FontAwesomeIcon icon={faFileCirclePlus} /> Extract Schema
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`firestore-schema-viewer ${
        isCollapsed ? "sidebar-collapsed" : ""
      } ${isFullscreen ? "fullscreen" : ""}`}
    >
      {/* Header */}
      <div className="schema-header">
        <div className="header-left">
          <h1>
            <FontAwesomeIcon icon={faDatabase} /> Firestore Database Schema
          </h1>
          <p className="header-subtitle">
            {Object.keys(schema).length} collections • {summary?.totalDocuments}{" "}
            documents • {summary?.totalFields} fields
          </p>
        </div>

        <div className="header-actions">
          <button
            className="btn btn-icon"
            onClick={loadSchema}
            title="Refresh Schema"
          >
            <FontAwesomeIcon icon={faRefresh} />
          </button>

          <button
            className="btn btn-primary"
            onClick={() => setExportDialogOpen(true)}
            disabled={exportingExcel}
          >
            {exportingExcel ? (
              <>
                <FontAwesomeIcon icon={faRefresh} spin /> Exporting...
              </>
            ) : (
              <>
                <FontAwesomeIcon icon={faFileExport} /> Export
              </>
            )}
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="search-container">
        <div className="search-input-wrapper">
          <FontAwesomeIcon icon={faSearch} className="search-icon" />
          <input
            type="text"
            placeholder="Search collections..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
          {searchTerm && (
            <button
              className="btn-clear-search"
              onClick={() => setSearchTerm("")}
            >
              <FontAwesomeIcon icon={faTimes} />
            </button>
          )}
        </div>
        <span className="search-count">
          {filteredCollections.length} collections
        </span>
      </div>

      {/* Summary Cards */}
      <div className="summary-cards">
        <div className="summary-card total-collections">
          <div className="card-icon">
            <FontAwesomeIcon icon={faTable} />
          </div>
          <div className="card-content">
            <h3>{Object.keys(schema).length}</h3>
            <p>Collections</p>
          </div>
        </div>

        <div className="summary-card total-documents">
          <div className="card-icon">
            <FontAwesomeIcon icon={faFileLines} />
          </div>
          <div className="card-content">
            <h3>{summary?.totalDocuments}</h3>
            <p>Documents</p>
          </div>
        </div>

        <div className="summary-card total-fields">
          <div className="card-icon">
            <FontAwesomeIcon icon={faKey} />
          </div>
          <div className="card-content">
            <h3>{summary?.totalFields}</h3>
            <p>Fields</p>
          </div>
        </div>

        <div className="summary-card last-updated">
          <div className="card-icon">
            <FontAwesomeIcon icon={faCalendar} />
          </div>
          <div className="card-content">
            <h3>
              {new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </h3>
            <p>Last Updated</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs-container">
        <div className="tabs">
          <button
            className={`tab ${activeTab === "collections" ? "active" : ""}`}
            onClick={() => setActiveTab("collections")}
          >
            <FontAwesomeIcon icon={faTable} /> Collections
          </button>
          <button
            className={`tab ${activeTab === "diagram" ? "active" : ""}`}
            onClick={() => setActiveTab("diagram")}
          >
            <FontAwesomeIcon icon={faDiagramProject} /> ER Diagram
          </button>
          <button
            className={`tab ${activeTab === "stats" ? "active" : ""}`}
            onClick={() => setActiveTab("stats")}
          >
            <FontAwesomeIcon icon={faChartBar} /> Statistics
          </button>
        </div>
      </div>

      {/* Collections Tab */}
      {activeTab === "collections" && (
        <div className="collections-view">
          {filteredCollections.length === 0 ? (
            <div className="no-results">
              <FontAwesomeIcon icon={faSearch} />
              <p>No collections found matching "{searchTerm}"</p>
            </div>
          ) : (
            <div className="collections-list">
              {filteredCollections.map(([collectionName, data]) => (
                <div key={collectionName} className="collection-card">
                  <div
                    className="collection-header"
                    onClick={() => toggleCollection(collectionName)}
                  >
                    <div className="collection-title">
                      <h3>{collectionName}</h3>
                      <div className="collection-meta">
                        <span className="meta-item">
                          <FontAwesomeIcon icon={faFileLines} />{" "}
                          {data.documentCount} documents
                        </span>
                        <span className="meta-item">
                          <FontAwesomeIcon icon={faKey} />{" "}
                          {Object.keys(data.fields).length} fields
                        </span>
                      </div>
                    </div>
                    <div className="collection-actions">
                      <button
                        className={`expand-btn ${
                          expandedCollections[collectionName] ? "expanded" : ""
                        }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCollection(collectionName);
                        }}
                      >
                        <FontAwesomeIcon
                          icon={
                            expandedCollections[collectionName]
                              ? faEyeSlash
                              : faEye
                          }
                        />
                      </button>
                    </div>
                  </div>

                  {expandedCollections[collectionName] && (
                    <div className="collection-details">
                      {Object.keys(data.fields).length === 0 ? (
                        <div className="no-fields">
                          <p>No fields found in sample documents</p>
                        </div>
                      ) : (
                        <div className="fields-table">
                          <div className="table-header">
                            <div className="table-cell">Field</div>
                            <div className="table-cell">Type</div>
                            <div className="table-cell">Required</div>
                            <div className="table-cell">Sample Values</div>
                          </div>

                          <div className="table-body">
                            {Object.entries(data.fields).map(
                              ([field, fieldData]) => {
                                const typeInfo = getTypeIcon(fieldData.type);
                                return (
                                  <div key={field} className="table-row">
                                    <div className="table-cell field-name">
                                      <span className="field-name-text">
                                        {field}
                                      </span>
                                    </div>
                                    <div className="table-cell field-type">
                                      <span
                                        className="type-badge"
                                        style={{
                                          backgroundColor:
                                            typeInfo.color + "20",
                                          color: typeInfo.color,
                                        }}
                                      >
                                        <FontAwesomeIcon icon={typeInfo.icon} />{" "}
                                        {fieldData.type}
                                      </span>
                                    </div>
                                    <div className="table-cell field-required">
                                      <span
                                        className={`required-badge ${
                                          fieldData.nullable
                                            ? "optional"
                                            : "required"
                                        }`}
                                      >
                                        {fieldData.nullable
                                          ? "Optional"
                                          : "Required"}
                                      </span>
                                    </div>
                                    <div className="table-cell field-samples">
                                      {fieldData.examples.map((ex, idx) => (
                                        <div key={idx} className="sample-value">
                                          {ex === null
                                            ? "null"
                                            : ex === undefined
                                            ? "undefined"
                                            : typeof ex === "object"
                                            ? JSON.stringify(ex).slice(0, 30) +
                                              "..."
                                            : String(ex).slice(0, 30)}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                );
                              }
                            )}
                          </div>
                        </div>
                      )}

                      <div className="collection-stats">
                        <div className="stats-card">
                          <h4>Field Statistics</h4>
                          <div className="stats-grid">
                            <div className="stat-item">
                              <span className="stat-label">Total Fields:</span>
                              <span className="stat-value">
                                {Object.keys(data.fields).length}
                              </span>
                            </div>
                            <div className="stat-item">
                              <span className="stat-label">Required:</span>
                              <span className="stat-value">
                                {data.fieldStatistics?.requiredFields || 0}
                              </span>
                            </div>
                            <div className="stat-item">
                              <span className="stat-label">Optional:</span>
                              <span className="stat-value">
                                {data.fieldStatistics?.optionalFields || 0}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ER Diagram Tab - WITH LIVE RENDERING */}
      {activeTab === "diagram" && (
        <div className="diagram-view">
          <div className="diagram-header">
            <h3>
              <FontAwesomeIcon icon={faDiagramProject} /> Entity Relationship
              Diagram
            </h3>
            <div className="diagram-controls">
              <div className="control-group">
                <FontAwesomeIcon icon={faEyeDropper} />
                <select
                  value={diagramTheme}
                  onChange={(e) => changeDiagramTheme(e.target.value)}
                  className="theme-select"
                >
                  <option value="default">Default Theme</option>
                  <option value="forest">Forest</option>
                  <option value="dark">Dark</option>
                  <option value="neutral">Neutral</option>
                </select>
              </div>
              <div className="control-group">
                <FontAwesomeIcon icon={faArrowsAltH} />
                <select
                  value={diagramLayout}
                  onChange={(e) => changeDiagramLayout(e.target.value)}
                  className="layout-select"
                >
                  <option value="TB">Top to Bottom</option>
                  <option value="LR">Left to Right</option>
                  <option value="RL">Right to Left</option>
                </select>
              </div>
              <div className="control-group simplify-toggle">
                <label className="toggle-label">
                  <input
                    type="checkbox"
                    checked={simplifyMermaid}
                    onChange={toggleSimplifyMermaid}
                  />
                  <span className="toggle-slider"></span>
                  Simplify Types
                </label>
              </div>
              <button
                className="btn btn-secondary"
                onClick={() => copyToClipboard(mermaidCode, "Mermaid Code")}
              >
                <FontAwesomeIcon icon={faCopy} />{" "}
                {copiedText === "Mermaid Code" ? "Copied!" : "Copy Code"}
              </button>
              <button
                className="btn btn-icon"
                onClick={toggleFullscreen}
                title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              >
                <FontAwesomeIcon icon={isFullscreen ? faCompress : faExpand} />
              </button>
              <button
                className="btn btn-primary"
                onClick={() => exportSchema("mermaid")}
              >
                <FontAwesomeIcon icon={faDownload} /> Export
              </button>
            </div>
          </div>

          <div className="diagram-container">
            <div ref={mermaidContainerRef} className="mermaid-diagram">
              {!mermaidRendered && (
                <div className="rendering-status">
                  <FontAwesomeIcon icon={faRefresh} spin />
                  <p>Rendering diagram...</p>
                  {simplifyMermaid && (
                    <p className="simplify-note">
                      (Complex types are being simplified)
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="diagram-raw-code">
              <div className="code-header">
                <h4>Mermaid Code</h4>
                <div className="code-actions">
                  <button
                    className="btn btn-small"
                    onClick={() => copyToClipboard(mermaidCode, "Mermaid Code")}
                  >
                    <FontAwesomeIcon icon={faCopy} /> Copy
                  </button>
                  <span className="simplify-status">
                    {simplifyMermaid ? "Simplified" : "Original"}
                  </span>
                </div>
              </div>
              <pre className="mermaid-code">
                {simplifyMermaid
                  ? cleanMermaidCode(mermaidCode)
                  : mermaidCode
                      .replace(/```mermaid\n/, "")
                      .replace(/\n```$/, "")}
              </pre>
            </div>
          </div>

          <div className="diagram-info">
            <div className="info-icon">
              <FontAwesomeIcon icon={faInfoCircle} />
            </div>
            <p>
              {simplifyMermaid
                ? 'Complex field types (object{...}, array<...>) have been simplified to "object" and "array" for Mermaid compatibility. '
                : 'Showing original field types. If diagram fails to render, enable "Simplify Types". '}
              You can copy the Mermaid code to use in documentation or{" "}
              <a
                href="https://mermaid.live"
                target="_blank"
                rel="noopener noreferrer"
              >
                mermaid.live
              </a>
              .
            </p>
          </div>
        </div>
      )}

      {/* Statistics Tab */}
      {activeTab === "stats" && summary && (
        <div className="statistics-view">
          <div className="stats-grid">
            <div className="stats-card">
              <h3>Collection Overview</h3>
              <div className="stats-table">
                <div className="table-header">
                  <div className="table-cell">Collection</div>
                  <div className="table-cell">Documents</div>
                  <div className="table-cell">Fields</div>
                </div>
                <div className="table-body">
                  {Object.entries(summary.collections).map(([name, stats]) => (
                    <div key={name} className="table-row">
                      <div className="table-cell">
                        <strong>{name}</strong>
                      </div>
                      <div className="table-cell">
                        <span className="count-badge">{stats.documents}</span>
                      </div>
                      <div className="table-cell">
                        <span className="count-badge">{stats.fields}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="stats-card">
              <h3>Field Type Distribution</h3>
              <div className="type-distribution">
                {Object.entries(
                  Object.values(schema).reduce((acc, collection) => {
                    Object.values(collection.fields).forEach((field) => {
                      const type = field.type;
                      acc[type] = (acc[type] || 0) + 1;
                    });
                    return acc;
                  }, {})
                ).map(([type, count]) => {
                  const typeInfo = getTypeIcon(type);
                  return (
                    <div key={type} className="type-item">
                      <div className="type-header">
                        <span
                          className="type-color"
                          style={{ backgroundColor: typeInfo.color }}
                        />
                        <span className="type-name">{type}</span>
                        <span className="type-count">{count}</span>
                      </div>
                      <div className="type-bar">
                        <div
                          className="type-fill"
                          style={{
                            width: `${(count / summary.totalFields) * 100}%`,
                            backgroundColor: typeInfo.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Export Dialog */}
      {exportDialogOpen && (
        <div className="export-dialog-overlay">
          <div className="export-dialog">
            <div className="dialog-header">
              <h3>Export Schema</h3>
              <button
                className="btn-close-dialog"
                onClick={() => setExportDialogOpen(false)}
                disabled={exportingExcel}
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>

            <div className="dialog-body">
              <p>Choose export format:</p>

              <div className="export-options">
                {/* Excel Export */}
                <div
                  className="export-option"
                  onClick={() => exportSchema("excel")}
                >
                  <div className="option-icon excel-icon">
                    <FontAwesomeIcon icon={faFileExcel} />
                  </div>
                  <div className="option-content">
                    <h4>Excel (.xlsx)</h4>
                    <p>Multi-sheet Excel with all data</p>
                    <small>
                      Includes: Summary, All Fields, Individual Collections,
                      Statistics, Relationships
                    </small>
                  </div>
                </div>

                {/* CSV Export */}
                <div
                  className="export-option"
                  onClick={() => exportSchema("csv")}
                >
                  <div className="option-icon csv-icon">
                    <FontAwesomeIcon icon={faFileCsv} />
                  </div>
                  <div className="option-content">
                    <h4>CSV (.csv)</h4>
                    <p>All fields in CSV format</p>
                    <small>Single sheet with all collections and fields</small>
                  </div>
                </div>

                {/* JSON Export */}
                <div
                  className="export-option"
                  onClick={() => exportSchema("json")}
                >
                  <div className="option-icon">
                    <span className="json-icon">{`{ }`}</span>
                  </div>
                  <div className="option-content">
                    <h4>JSON</h4>
                    <p>Complete schema with metadata</p>
                    <small>Raw schema data for programmatic use</small>
                  </div>
                </div>

                {/* Markdown Export */}
                <div
                  className="export-option"
                  onClick={() => exportSchema("markdown")}
                >
                  <div className="option-icon">
                    <FontAwesomeIcon icon={faFileLines} />
                  </div>
                  <div className="option-content">
                    <h4>Markdown</h4>
                    <p>Documentation with Mermaid diagram</p>
                    <small>For documentation and reports</small>
                  </div>
                </div>

                {/* Mermaid Export */}
                <div
                  className="export-option"
                  onClick={() => exportSchema("mermaid")}
                >
                  <div className="option-icon">
                    <FontAwesomeIcon icon={faDiagramProject} />
                  </div>
                  <div className="option-content">
                    <h4>Mermaid ERD</h4>
                    <p>Entity Relationship Diagram code</p>
                    <small>Mermaid.js code for diagrams</small>
                  </div>
                </div>
              </div>

              {exportingExcel && (
                <div className="export-progress">
                  <FontAwesomeIcon icon={faRefresh} spin />
                  <span>Generating Excel file...</span>
                </div>
              )}
            </div>

            <div className="dialog-footer">
              <p className="export-info">
                <FontAwesomeIcon icon={faInfoCircle} />
                Excel export includes multiple sheets with comprehensive schema
                information
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Copy Notification */}
      {copiedText && (
        <div className="copy-notification">
          <FontAwesomeIcon icon={faClipboardCheck} />
          <span>{copiedText} copied to clipboard!</span>
        </div>
      )}
    </div>
  );
};

export default FirestoreSchemaViewer;
