// StaffBadOrderReviewModal.jsx
import React, { useState, useEffect } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faTimesCircle,
  faExclamationTriangle,
  faCheckCircle,
  faTimes,
  faEye,
  faDownload,
  faClock,
  faUser,
  faReceipt,
  faCommentDots,
  faPaperclip,
  faMoneyBillWave,
  faExchangeAlt,
  faUndo,
  faBox,
  faFilePdf, // Added for file types
  faFileImage, // Added for file types
  faFileAlt, // Added for file types
} from "@fortawesome/free-solid-svg-icons";
import "./StaffBadOrderReviewModal.scss";

const StaffBadOrderReviewModal = ({
  report,
  onClose,
  onApprove,
  onReject,
  onRequestMoreInfo,
}) => {
  if (!report) return null;

  const [decision, setDecision] = useState({
    action: "approve",
    notes: "",
    staffAction: "",
    refundAmount: 0,
  });

  const [expandedImage, setExpandedImage] = useState(null);

  // --- Auto-calculate Refund (Existing Logic) ---
  useEffect(() => {
    if (!report) return;
    let refundAmount = 0;
    let staffAction = "replace";

    if (report.requestedAction === "full_refund") {
      refundAmount = report.order?.totalAmount || report.orderTotal || 0;
      staffAction = "refund_only";
    } else if (
      report.requestedAction === "partial_refund" ||
      report.requestedAction === "refund"
    ) {
      refundAmount =
        report.items?.reduce((total, item) => {
          const price = item.price || 0;
          const quantity = item.reportedQuantity || 1;
          return total + price * quantity;
        }, 0) || 0;
      staffAction = "refund_replace";
    } else if (report.requestedAction === "replace") {
      staffAction = "replace";
      refundAmount = 0;
    }

    setDecision((prev) => ({ ...prev, refundAmount, staffAction }));
  }, [report]);

  // --- Helper Functions ---
  const formatDate = (date) => {
    if (!date) return "N/A";
    try {
      const d = date.toDate ? date.toDate() : new Date(date);
      return d.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (e) {
      return "Invalid Date";
    }
  };

  const totalReportedItems =
    report.items?.reduce(
      (sum, item) => sum + (item.reportedQuantity || 1),
      0
    ) || 0;

  const handleSubmit = () => {
    if (!decision.notes.trim() && decision.action !== "approve") {
      alert("Please add notes explaining your decision");
      return;
    }
    const decisionData = {
      ...decision,
      reviewedAt: new Date(),
      reviewedBy: "Staff Member",
      reportId: report.id,
      customerRequestedAction: report.requestedAction,
    };

    if (decision.action === "approve") onApprove(decisionData);
    else if (decision.action === "reject") onReject(decisionData);
    else onRequestMoreInfo(decisionData);
  };

  const handleDownloadFile = (url, filename) => {
    if (!url) {
      alert(
        "File URL is missing. The user may have failed to upload this file."
      );
      return;
    }
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank"; // Open in new tab
    link.download = filename || "evidence";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // --- Helper to check if file is an image ---
  const isImageFile = (file) => {
    const type = file.type || "";
    const name = file.name || "";
    return (
      type.startsWith("image/") || name.match(/\.(jpg|jpeg|png|gif|webp)$/i)
    );
  };

  return (
    <div className="staff-bad-order-review-modal modal-overlay">
      <div className="modal-content review-modal">
        <div className="modal-header warning-header">
          <h3>
            <FontAwesomeIcon icon={faEye} /> Review Bad Order Report
          </h3>
          <button onClick={onClose}>
            <FontAwesomeIcon icon={faTimesCircle} />
          </button>
        </div>

        <div className="modal-body">
          {/* Status Badge */}
          <div className="report-status-section">
            <div className="status-badge pending">
              <FontAwesomeIcon icon={faClock} /> <span>Pending Review</span>
            </div>
            <div className="report-date">
              Submitted: {formatDate(report.submittedAt)}
            </div>
          </div>

          {/* Info Grid (Customer & Order) - Unchanged for brevity, assume standard layout */}
          <div className="info-grid">
            <div className="info-card">
              <h4>
                <FontAwesomeIcon icon={faUser} /> Customer
              </h4>
              <div className="info-content">
                <div className="info-row">
                  <span className="label">Name:</span>{" "}
                  <span className="value">{report.customerName}</span>
                </div>
                <div className="info-row">
                  <span className="label">Email:</span>{" "}
                  <span className="value">{report.customerEmail}</span>
                </div>
              </div>
            </div>
            <div className="info-card">
              <h4>
                <FontAwesomeIcon icon={faReceipt} /> Order
              </h4>
              <div className="info-content">
                <div className="info-row">
                  <span className="label">ID:</span>{" "}
                  <span className="value">#{report.orderId?.slice(-8)}</span>
                </div>
                <div className="info-row">
                  <span className="label">Total:</span>{" "}
                  <span className="value">₱{report.orderTotal || 0}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Reported Items List - Unchanged */}
          {report.items && report.items.length > 0 && (
            <div className="reported-items-section">
              <h4>
                <FontAwesomeIcon icon={faBox} /> Reported Items (
                {report.items.filter((i) => i.reportedQuantity > 0).length})
              </h4>
              <div className="items-list">
                {report.items
                  .filter((i) => i.reportedQuantity > 0)
                  .map((item, idx) => (
                    <div key={idx} className="reported-item-card">
                      <div className="item-header">
                        <span className="item-name">{item.name}</span>
                        <span className="item-status warning">
                          <FontAwesomeIcon icon={faExclamationTriangle} /> Issue
                        </span>
                      </div>
                      <div className="item-details-row">
                        <span>Qty: {item.reportedQuantity}</span>
                        <span>
                          Val: ₱
                          {((item.price || 0) * item.reportedQuantity).toFixed(
                            2
                          )}
                        </span>
                      </div>
                      {item.issue && (
                        <div className="issue-desc">"{item.issue}"</div>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* --- EVIDENCE SECTION (UPDATED) --- */}
          {report.attachments && report.attachments.length > 0 && (
            <div className="evidence-section">
              <h4>
                <FontAwesomeIcon icon={faPaperclip} />
                Evidence Provided ({report.attachments.length})
              </h4>

              <div className="evidence-grid">
                {report.attachments.map((att, index) => {
                  const isImg = isImageFile(att);
                  const hasUrl = !!att.url;

                  return (
                    <div key={index} className="evidence-item" title={att.name}>
                      {hasUrl && isImg ? (
                        // CASE 1: Valid Image URL -> Show Preview
                        <div
                          className="image-evidence"
                          onClick={() => setExpandedImage(att.url)}
                        >
                          <img src={att.url} alt="evidence" />
                          <div className="image-overlay">
                            <FontAwesomeIcon icon={faEye} />
                          </div>
                        </div>
                      ) : (
                        // CASE 2: Not an Image OR Missing URL -> Show File Card
                        <div
                          className={`file-evidence ${
                            !hasUrl ? "disabled" : ""
                          }`}
                          onClick={() =>
                            hasUrl && handleDownloadFile(att.url, att.name)
                          }
                        >
                          <div className="file-icon">
                            <FontAwesomeIcon
                              icon={
                                !hasUrl
                                  ? faExclamationTriangle
                                  : isImg
                                  ? faFileImage
                                  : faFilePdf
                              }
                              className={!hasUrl ? "text-danger" : ""}
                            />
                          </div>
                          <div className="file-info">
                            <span className="file-name">{att.name}</span>
                            <span className="file-status">
                              {hasUrl ? "Click to Open" : "File Missing"}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Customer Description */}
          <div className="customer-description-section">
            <h4>
              <FontAwesomeIcon icon={faCommentDots} /> Description
            </h4>
            <div className="description-card">
              <p>
                <strong>Reason:</strong> {report.reason}
              </p>
              <p>{report.description || "No additional details provided."}</p>
            </div>
          </div>

          {/* Staff Decision Form (Same as before) */}
          <div className="staff-decision-section">
            <h4>
              <FontAwesomeIcon icon={faCheckCircle} /> Decision
            </h4>
            <div className="decision-form">
              {/* Radio buttons for Approve/Reject/Request Info */}
              <div className="decision-options">
                <label
                  className={`decision-option ${
                    decision.action === "approve" ? "selected" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="d"
                    value="approve"
                    checked={decision.action === "approve"}
                    onChange={(e) =>
                      setDecision({ ...decision, action: e.target.value })
                    }
                  />
                  <span>Approve</span>
                </label>
                <label
                  className={`decision-option ${
                    decision.action === "reject" ? "selected" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="d"
                    value="reject"
                    checked={decision.action === "reject"}
                    onChange={(e) =>
                      setDecision({ ...decision, action: e.target.value })
                    }
                  />
                  <span>Reject</span>
                </label>
                <label
                  className={`decision-option ${
                    decision.action === "request_info" ? "selected" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="d"
                    value="request_info"
                    checked={decision.action === "request_info"}
                    onChange={(e) =>
                      setDecision({ ...decision, action: e.target.value })
                    }
                  />
                  <span>Request Info</span>
                </label>
              </div>

              <textarea
                placeholder="Staff notes (required for rejection)..."
                value={decision.notes}
                onChange={(e) =>
                  setDecision({ ...decision, notes: e.target.value })
                }
              />
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleSubmit}
            disabled={decision.action !== "approve" && !decision.notes}
          >
            Submit Decision
          </button>
        </div>
      </div>

      {/* Expanded Image Modal */}
      {expandedImage && (
        <div
          className="image-expand-modal"
          onClick={() => setExpandedImage(null)}
        >
          <div
            className="image-expand-content"
            onClick={(e) => e.stopPropagation()}
          >
            <img src={expandedImage} alt="Expanded" />
            <button
              className="close-expand"
              onClick={() => setExpandedImage(null)}
            >
              <FontAwesomeIcon icon={faTimes} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default StaffBadOrderReviewModal;
