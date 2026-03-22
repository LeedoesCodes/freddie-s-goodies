// CustomerBadOrderModal.jsx
import React, { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faTimesCircle,
  faExclamationTriangle,
  faBox,
  faCamera,
  faPaperclip,
  faCheckCircle,
  faInfoCircle,
  faShoppingCart,
  faSpinner,
} from "@fortawesome/free-solid-svg-icons";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
// FIX: Go up 3 levels to reach src/Firebase
import { storage } from "../../../Firebase/firebase";
import "./CustomerBadOrderModal.scss";

const CustomerBadOrderModal = ({ order, onClose, onSubmitReport }) => {
  if (!order) return null;

  const [isSubmitting, setIsSubmitting] = useState(false);

  // State for the report
  const [report, setReport] = useState({
    reason: "",
    description: "",
    items: order.items.map((item) => ({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      reportedQuantity: 0,
      issue: "",
    })),
    attachments: [],
    requestedAction: "replace",
    contactPreference: "email",
  });

  // Handle file attachment
  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    if (files.length + report.attachments.length > 5) {
      alert("Maximum 5 attachments allowed");
      return;
    }

    const newAttachments = files.map((file) => ({
      id: Date.now() + Math.random(),
      file, // Store the raw file for uploading later
      name: file.name,
      size: file.size,
      type: file.type,
      preview: file.type.startsWith("image/")
        ? URL.createObjectURL(file) // Local preview only
        : null,
    }));

    setReport((prev) => ({
      ...prev,
      attachments: [...prev.attachments, ...newAttachments],
    }));
  };

  const handleRemoveAttachment = (id) => {
    setReport((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((att) => att.id !== id),
    }));
  };

  const updateItemReport = (itemIndex, field, value) => {
    const updatedItems = [...report.items];
    updatedItems[itemIndex] = {
      ...updatedItems[itemIndex],
      [field]: value,
    };

    if (field === "reportedQuantity" && value === 0) {
      updatedItems[itemIndex].issue = "";
    }

    setReport((prev) => ({
      ...prev,
      items: updatedItems,
    }));
  };

  const affectedItems = report.items.filter(
    (item) => item.reportedQuantity > 0
  ).length;

  const totalReportedItems = report.items.reduce(
    (sum, item) => sum + (item.reportedQuantity || 0),
    0
  );

  const validateReport = () => {
    if (!report.reason) {
      alert("Please select a reason for the bad order");
      return false;
    }

    if (affectedItems === 0) {
      alert("Please specify at least one item with issues");
      return false;
    }

    const itemsWithoutIssues = report.items.filter(
      (item) => item.reportedQuantity > 0 && !item.issue.trim()
    );

    if (itemsWithoutIssues.length > 0) {
      alert("Please describe the issue for all reported items");
      return false;
    }

    return true;
  };

  // --- Image Upload Function ---
  const uploadAttachments = async () => {
    if (report.attachments.length === 0) return [];

    const uploadPromises = report.attachments.map(async (att) => {
      // Create a unique reference: bad-orders/ORDER_ID/FILE_NAME_TIMESTAMP
      const storageRef = ref(
        storage,
        `bad-orders/${order.id}/${att.name}_${Date.now()}`
      );

      // Upload the raw file
      await uploadBytes(storageRef, att.file);

      // Get the permanent URL
      const downloadURL = await getDownloadURL(storageRef);

      return {
        name: att.name,
        size: att.size,
        type: att.type,
        url: downloadURL,
      };
    });

    return Promise.all(uploadPromises);
  };

  // --- Handle Submission ---
  const handleSubmit = async () => {
    if (!validateReport()) return;

    setIsSubmitting(true);

    try {
      // 1. Upload images first
      const uploadedFiles = await uploadAttachments();

      // 2. Prepare data with REAL URLs
      const reportData = {
        orderId: order.id,
        orderDate: order.createdAt,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,

        reason: report.reason,
        description: report.description,
        items: report.items,
        requestedAction: report.requestedAction,
        contactPreference: report.contactPreference,

        attachments: uploadedFiles, // Use the processed files with URLs

        submittedAt: new Date().toISOString(),
        status: "pending_review",
      };

      // 3. Send to parent component
      await onSubmitReport(reportData);
    } catch (error) {
      console.error("Error uploading report:", error);
      alert("Failed to upload images. Please check your connection.");
      setIsSubmitting(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return "N/A";
    try {
      if (date.toDate) {
        return date.toDate().toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        });
      }
      return new Date(date).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch (error) {
      return "Invalid Date";
    }
  };

  return (
    <div className="customer-bad-order-modal modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h3>
            <FontAwesomeIcon icon={faExclamationTriangle} />
            Report Bad Order
          </h3>
          <button
            onClick={onClose}
            className="close-btn"
            disabled={isSubmitting}
          >
            <FontAwesomeIcon icon={faTimesCircle} />
          </button>
        </div>

        <div className="modal-body">
          {/* Order Info Section */}
          <div className="order-info-section">
            <h4>
              <FontAwesomeIcon icon={faShoppingCart} /> Order Details
            </h4>
            <div className="order-details">
              <div className="detail-row">
                <span className="label">Order ID:</span>
                <span className="value">
                  #{order.id?.slice(-8) || order.id}
                </span>
              </div>
              <div className="detail-row">
                <span className="label">Order Date:</span>
                <span className="value">{formatDate(order.createdAt)}</span>
              </div>
              <div className="detail-row">
                <span className="label">Total Items:</span>
                <span className="value">{order.items?.length || 0} items</span>
              </div>
            </div>
          </div>

          {/* Instructions */}
          <div className="instructions-section">
            <div className="instructions-header">
              <FontAwesomeIcon icon={faInfoCircle} />
              <span>How to Report a Bad Order</span>
            </div>
            <div className="instructions-list">
              <div className="instruction-item">
                <span className="step">1</span>
                <span>Select items with issues</span>
              </div>
              <div className="instruction-item">
                <span className="step">2</span>
                <span>Specify quantity affected</span>
              </div>
              <div className="instruction-item">
                <span className="step">3</span>
                <span>Describe the issue</span>
              </div>
              <div className="instruction-item">
                <span className="step">4</span>
                <span>Upload photos (optional)</span>
              </div>
              <div className="instruction-item">
                <span className="step">5</span>
                <span>Submit for review</span>
              </div>
            </div>
          </div>

          {/* Items Section */}
          <div className="items-section">
            <h4>
              <FontAwesomeIcon icon={faBox} /> Order Items
            </h4>
            <div className="items-list">
              {report.items.map((item, index) => (
                <div
                  key={item.id}
                  className={`item-card ${
                    item.reportedQuantity > 0 ? "has-issue" : ""
                  }`}
                >
                  <div className="item-header">
                    <div className="item-info">
                      <span className="item-name">{item.name}</span>
                      <span className="item-quantity">
                        Ordered: {item.quantity}
                      </span>
                    </div>
                    <div className="item-actions">
                      <button
                        type="button"
                        className={`toggle-issue-btn ${
                          item.reportedQuantity > 0 ? "active" : ""
                        }`}
                        onClick={() => {
                          const newQuantity = item.reportedQuantity > 0 ? 0 : 1;
                          updateItemReport(
                            index,
                            "reportedQuantity",
                            newQuantity
                          );
                        }}
                      >
                        {item.reportedQuantity > 0
                          ? "Has Issue ✓"
                          : "Report Issue"}
                      </button>
                    </div>
                  </div>

                  {item.reportedQuantity > 0 && (
                    <div className="issue-details">
                      <div className="form-group">
                        <label>Quantity Affected</label>
                        <div className="quantity-control">
                          <button
                            type="button"
                            onClick={() =>
                              updateItemReport(
                                index,
                                "reportedQuantity",
                                Math.max(0, item.reportedQuantity - 1)
                              )
                            }
                          >
                            -
                          </button>
                          <input
                            type="number"
                            value={item.reportedQuantity}
                            readOnly
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateItemReport(
                                index,
                                "reportedQuantity",
                                Math.min(
                                  item.quantity,
                                  item.reportedQuantity + 1
                                )
                              )
                            }
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <div className="form-group">
                        <label>Description</label>
                        <textarea
                          value={item.issue}
                          onChange={(e) =>
                            updateItemReport(index, "issue", e.target.value)
                          }
                          placeholder="What's wrong?"
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* General Info Section */}
          <div className="general-section">
            <h4>Report Details</h4>
            <div className="form-group">
              <label>Main Reason *</label>
              <select
                value={report.reason}
                onChange={(e) =>
                  setReport({ ...report, reason: e.target.value })
                }
              >
                <option value="">Select a reason...</option>
                <option value="damaged">Damaged Items</option>
                <option value="expired">Expired Items</option>
                <option value="wrong_item">Wrong Item</option>
                <option value="missing_item">Missing Items</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="form-group">
              <label>Additional Details</label>
              <textarea
                value={report.description}
                onChange={(e) =>
                  setReport({ ...report, description: e.target.value })
                }
              />
            </div>

            {/* Attachments Section */}
            <div className="attachments-section">
              <h5>
                <FontAwesomeIcon icon={faCamera} /> Photos (Optional)
              </h5>
              <div className="file-upload-area">
                <label className="upload-btn">
                  <FontAwesomeIcon icon={faPaperclip} /> Choose Files
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleFileUpload}
                    style={{ display: "none" }}
                  />
                </label>
              </div>
              <div className="attachments-list">
                {report.attachments.map((att) => (
                  <div key={att.id} className="attachment-item">
                    {att.preview ? (
                      <img src={att.preview} alt="preview" />
                    ) : (
                      <span>{att.name}</span>
                    )}
                    <button onClick={() => handleRemoveAttachment(att.id)}>
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Requested Action */}
            <div className="form-group">
              <label>Requested Action</label>
              <div className="action-options">
                {["replace", "partial_refund", "full_refund"].map((action) => (
                  <label key={action} className="action-option">
                    <input
                      type="radio"
                      name="reqAction"
                      value={action}
                      checked={report.requestedAction === action}
                      onChange={(e) =>
                        setReport({
                          ...report,
                          requestedAction: e.target.value,
                        })
                      }
                    />
                    <span>{action.replace("_", " ")}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button
            className="cancel-btn"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            className="submit-btn"
            onClick={handleSubmit}
            disabled={!report.reason || affectedItems === 0 || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <FontAwesomeIcon icon={faSpinner} spin /> Uploading...
              </>
            ) : (
              <>
                <FontAwesomeIcon icon={faCheckCircle} /> Submit Report
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CustomerBadOrderModal;
