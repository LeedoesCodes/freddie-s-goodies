import React, { useState, useEffect } from "react";
import { FirestoreSchemaExtractor } from "./firestore-schema-extractor";
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Chip,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  CircularProgress,
  Alert,
  Tabs,
  Tab,
  Button,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import CollectionsIcon from "@mui/icons-material/Collections";
import TableChartIcon from "@mui/icons-material/TableChart";
import SchemaIcon from "@mui/icons-material/Schema";
import DownloadIcon from "@mui/icons-material/Download";

const FirestoreERDViewer = () => {
  const [schema, setSchema] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState(0);
  const [mermaidCode, setMermaidCode] = useState("");

  useEffect(() => {
    loadSchema();
  }, []);

  const loadSchema = async () => {
    setLoading(true);
    setError(null);

    try {
      const extractor = new FirestoreSchemaExtractor();
      const extractedSchema = await extractor.extractSchema();
      setSchema(extractedSchema);

      // Generate Mermaid diagram
      const mermaid = extractor.generateMermaidDiagram();
      setMermaidCode(mermaid);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const exportSchema = () => {
    if (!schema) return;

    const dataStr = JSON.stringify(schema, null, 2);
    const dataUri =
      "data:application/json;charset=utf-8," + encodeURIComponent(dataStr);

    const exportFileDefaultName = `firestore-schema-${
      new Date().toISOString().split("T")[0]
    }.json`;

    const linkElement = document.createElement("a");
    linkElement.setAttribute("href", dataUri);
    linkElement.setAttribute("download", exportFileDefaultName);
    linkElement.click();
  };

  const getTypeColor = (type) => {
    const typeMap = {
      string: "#4caf50",
      number: "#2196f3",
      boolean: "#ff9800",
      timestamp: "#9c27b0",
      array: "#f44336",
      object: "#795548",
      reference: "#607d8b",
      geopoint: "#00bcd4",
      null: "#9e9e9e",
      undefined: "#9e9e9e",
    };

    const baseType = type.split("<")[0].split("{")[0];
    return typeMap[baseType] || "#673ab7";
  };

  if (loading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="400px"
      >
        <CircularProgress />
        <Typography ml={2}>Extracting Firestore schema...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mt: 2 }}>
        Error extracting schema: {error}
        <Button onClick={loadSchema} sx={{ ml: 2 }}>
          Retry
        </Button>
      </Alert>
    );
  }

  if (!schema) {
    return (
      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            No Schema Loaded
          </Typography>
          <Button
            variant="contained"
            startIcon={<SchemaIcon />}
            onClick={loadSchema}
          >
            Extract Firestore Schema
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Box sx={{ width: "100%" }}>
      <Box
        display="flex"
        justifyContent="space-between"
        alignItems="center"
        mb={3}
      >
        <Typography variant="h4" component="h1">
          🔥 Firestore Database Schema
        </Typography>
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={exportSchema}
        >
          Export JSON
        </Button>
      </Box>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}>
              <Typography variant="subtitle2" color="text.secondary">
                Collections
              </Typography>
              <Typography variant="h4">{Object.keys(schema).length}</Typography>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Typography variant="subtitle2" color="text.secondary">
                Total Documents
              </Typography>
              <Typography variant="h4">
                {Object.values(schema).reduce(
                  (sum, col) => sum + col.documentCount,
                  0
                )}
              </Typography>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Typography variant="subtitle2" color="text.secondary">
                Total Fields
              </Typography>
              <Typography variant="h4">
                {Object.values(schema).reduce(
                  (sum, col) => sum + Object.keys(col.fields).length,
                  0
                )}
              </Typography>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Typography variant="subtitle2" color="text.secondary">
                Subcollections
              </Typography>
              <Typography variant="h4">
                {Object.values(schema).reduce(
                  (sum, col) => sum + col.subcollections.length,
                  0
                )}
              </Typography>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Tabs
        value={activeTab}
        onChange={(e, newValue) => setActiveTab(newValue)}
        sx={{ mb: 3 }}
      >
        <Tab icon={<TableChartIcon />} label="Table View" />
        <Tab icon={<CollectionsIcon />} label="Collection Details" />
        <Tab icon={<SchemaIcon />} label="ER Diagram" />
      </Tabs>

      {activeTab === 0 && (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>
                  <strong>Collection</strong>
                </TableCell>
                <TableCell>
                  <strong>Documents</strong>
                </TableCell>
                <TableCell>
                  <strong>Fields</strong>
                </TableCell>
                <TableCell>
                  <strong>Subcollections</strong>
                </TableCell>
                <TableCell>
                  <strong>Sample Fields</strong>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {Object.entries(schema).map(([collectionName, data]) => (
                <TableRow key={collectionName}>
                  <TableCell>
                    <Typography variant="subtitle1" fontWeight="bold">
                      {collectionName}
                    </Typography>
                  </TableCell>
                  <TableCell>{data.documentCount}</TableCell>
                  <TableCell>{Object.keys(data.fields).length}</TableCell>
                  <TableCell>
                    {data.subcollections.length > 0 ? (
                      <Box display="flex" gap={0.5} flexWrap="wrap">
                        {data.subcollections.map((sub) => (
                          <Chip
                            key={sub}
                            label={sub}
                            size="small"
                            variant="outlined"
                          />
                        ))}
                      </Box>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        None
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Box display="flex" gap={0.5} flexWrap="wrap">
                      {Object.keys(data.fields)
                        .slice(0, 5)
                        .map((field) => (
                          <Chip
                            key={field}
                            label={field}
                            size="small"
                            sx={{
                              backgroundColor:
                                getTypeColor(data.fields[field].type) + "20",
                              color: getTypeColor(data.fields[field].type),
                              borderColor: getTypeColor(
                                data.fields[field].type
                              ),
                            }}
                          />
                        ))}
                      {Object.keys(data.fields).length > 5 && (
                        <Chip
                          label={`+${Object.keys(data.fields).length - 5}`}
                          size="small"
                        />
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {activeTab === 1 && (
        <Box>
          {Object.entries(schema).map(([collectionName, data]) => (
            <Accordion key={collectionName}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Box
                  width="100%"
                  display="flex"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <Typography variant="h6">{collectionName}</Typography>
                  <Box display="flex" gap={2}>
                    <Chip label={`${data.documentCount} docs`} size="small" />
                    <Chip
                      label={`${Object.keys(data.fields).length} fields`}
                      size="small"
                    />
                  </Box>
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                <Grid container spacing={3}>
                  <Grid item xs={12} md={8}>
                    <Typography variant="subtitle2" gutterBottom>
                      FIELDS
                    </Typography>
                    <TableContainer component={Paper} variant="outlined">
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>
                              <strong>Field</strong>
                            </TableCell>
                            <TableCell>
                              <strong>Type</strong>
                            </TableCell>
                            <TableCell>
                              <strong>Required</strong>
                            </TableCell>
                            <TableCell>
                              <strong>Sample Values</strong>
                            </TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {Object.entries(data.fields).map(
                            ([field, fieldData]) => (
                              <TableRow key={field}>
                                <TableCell>
                                  <Typography
                                    variant="body2"
                                    fontWeight="medium"
                                  >
                                    {field}
                                  </Typography>
                                </TableCell>
                                <TableCell>
                                  <Chip
                                    label={fieldData.type}
                                    size="small"
                                    sx={{
                                      backgroundColor:
                                        getTypeColor(fieldData.type) + "20",
                                      color: getTypeColor(fieldData.type),
                                    }}
                                  />
                                </TableCell>
                                <TableCell>
                                  {fieldData.nullable ? (
                                    <Chip
                                      label="Optional"
                                      size="small"
                                      color="default"
                                    />
                                  ) : (
                                    <Chip
                                      label="Required"
                                      size="small"
                                      color="primary"
                                    />
                                  )}
                                </TableCell>
                                <TableCell>
                                  <Typography
                                    variant="body2"
                                    noWrap
                                    sx={{ maxWidth: 200 }}
                                  >
                                    {fieldData.examples.map((ex, idx) => (
                                      <span key={idx}>
                                        {JSON.stringify(ex).substring(0, 30)}
                                        {JSON.stringify(ex).length > 30
                                          ? "..."
                                          : ""}
                                        {idx < fieldData.examples.length - 1
                                          ? ", "
                                          : ""}
                                      </span>
                                    ))}
                                  </Typography>
                                </TableCell>
                              </TableRow>
                            )
                          )}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Grid>

                  <Grid item xs={12} md={4}>
                    <Typography variant="subtitle2" gutterBottom>
                      METADATA
                    </Typography>
                    <Card variant="outlined">
                      <CardContent>
                        <Box mb={2}>
                          <Typography variant="caption" color="text.secondary">
                            Subcollections
                          </Typography>
                          <Box
                            display="flex"
                            flexWrap="wrap"
                            gap={0.5}
                            mt={0.5}
                          >
                            {data.subcollections.length > 0 ? (
                              data.subcollections.map((sub) => (
                                <Chip key={sub} label={sub} size="small" />
                              ))
                            ) : (
                              <Typography
                                variant="body2"
                                color="text.secondary"
                              >
                                No subcollections
                              </Typography>
                            )}
                          </Box>
                        </Box>

                        <Box>
                          <Typography variant="caption" color="text.secondary">
                            Field Types Distribution
                          </Typography>
                          <Box mt={1}>
                            {Object.values(data.fields).reduce((acc, field) => {
                              const type = field.type;
                              acc[type] = (acc[type] || 0) + 1;
                              return acc;
                            }, {})}
                          </Box>
                        </Box>
                      </CardContent>
                    </Card>
                  </Grid>
                </Grid>
              </AccordionDetails>
            </Accordion>
          ))}
        </Box>
      )}

      {activeTab === 2 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Mermaid ER Diagram
            </Typography>
            <Box
              component="pre"
              sx={{
                p: 2,
                bgcolor: "grey.100",
                borderRadius: 1,
                overflow: "auto",
                maxHeight: 500,
                fontFamily: "monospace",
              }}
            >
              {mermaidCode}
            </Box>
            <Typography variant="body2" color="text.secondary" mt={2}>
              Copy this code to{" "}
              <a
                href="https://mermaid.live"
                target="_blank"
                rel="noopener noreferrer"
              >
                mermaid.live
              </a>{" "}
              to visualize the diagram
            </Typography>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default FirestoreERDViewer;
