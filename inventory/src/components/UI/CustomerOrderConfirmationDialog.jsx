// CustomerOrderConfirmationDialog.jsx
import React, { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faReceipt,
  faCheckCircle,
  faTimesCircle,
  faPlus,
  faMinus,
  faTrash,
  faCreditCard,
  faMoneyBillWave,
  faUniversity,
  faChevronDown,
  faUser,
  faTruck,
  faBoxOpen,
  faInfoCircle,
  faEdit,
  faExclamationCircle,
  faWarning,
  faClock,
  faCalendarAlt,
  faMoneyCheck, // Added for Cheque icon
} from "@fortawesome/free-solid-svg-icons";
import "../../styles/CustomerOrderConfirmationDialog.scss";

const CustomerOrderConfirmationDialog = ({
  isOpen,
  onConfirm,
  onCancel,
  orderDetails,
  customerName,
  customerEmail,
  customerPhone,
  customerAddress,
  deliveryMethod,
  orderNotes,
  totalItems,
  totalAmount,
  customerDiscounts = [],
  onQuantityChange,
  onRemoveItem,
  isCustomerView = true,
  profileDataLoaded = false,
  onEditProfile,
}) => {
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [dueDate, setDueDate] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  if (!isOpen) return null;

  // --- UPDATED PAYMENT METHODS (Replaced GCash with Cheque) ---
  const paymentMethods = [
    {
      id: "cash",
      name: "Cash",
      icon: faMoneyBillWave,
      description: "Pay with cash upon delivery/pickup",
      color: "#28a745", // Green
    },
    {
      id: "cheque", // REPLACED GCASH
      name: "Cheque",
      icon: faMoneyCheck,
      description: "Pay with cheque",
      color: "#007bff", // Blue (Taking GCash's color slot)
    },
    {
      id: "bank_transfer",
      name: "Bank Transfer",
      icon: faUniversity,
      description: "Pay via bank transfer",
      color: "#6f42c1", // Purple
    },
    {
      id: "credit",
      name: "Credit / Pay Later",
      icon: faClock,
      description: "Pay later (Subject to approval)",
      color: "#fd7e14", // Orange
    },
  ];

  const selectedPaymentMethod = paymentMethods.find(
    (method) => method.id === paymentMethod
  );

  // Set Payment Method & Handle Default Due Date for Credit
  const handlePaymentMethodChange = (methodId) => {
    setPaymentMethod(methodId);
    setIsDropdownOpen(false);

    if (methodId === "credit" && !dueDate) {
      const defaultDate = new Date();
      defaultDate.setDate(defaultDate.getDate() + 30);
      setDueDate(defaultDate.toISOString().split("T")[0]);
    }

    if (methodId !== "credit") {
      setDueDate("");
    }
  };

  const handleDueDateChange = (e) => {
    setDueDate(e.target.value);
  };

  const handleQuantityChange = (itemId, delta) => {
    if (onQuantityChange) onQuantityChange(itemId, delta);
  };

  const handleRemoveItem = (itemId) => {
    if (onRemoveItem) onRemoveItem(itemId);
  };

  // --- VALIDATION LOGIC ---
  const validateCustomerInfo = () => {
    const errors = [];
    const warnings = [];

    if (!customerName || customerName.trim() === "") {
      errors.push("Name is required");
    }

    if (!customerPhone || customerPhone.trim() === "") {
      errors.push("Phone number is required to place an order");
    } else if (!/^09\d{9}$/.test(customerPhone.replace(/\D/g, ""))) {
      warnings.push(
        "Please double-check your mobile number format (09XXXXXXXXX)"
      );
    }

    if (deliveryMethod === "delivery") {
      if (!customerAddress || customerAddress.trim() === "") {
        errors.push("Delivery address is required for delivery orders");
      }
    }

    return { errors, warnings };
  };

  const { errors, warnings } = validateCustomerInfo();

  // Logic checks
  const isDueDateInPast =
    dueDate && new Date(dueDate) < new Date().setHours(0, 0, 0, 0);
  const isDueDateRequired = paymentMethod === "credit" && !dueDate;

  const hasCriticalErrors =
    errors.length > 0 || isDueDateInPast || isDueDateRequired;

  const deliveryFee = deliveryMethod === "delivery" ? 50 : 0;
  const finalTotal = totalAmount + deliveryFee;

  const handleConfirmWithPayment = async () => {
    if (isProcessing) return;

    const { errors: currentErrors } = validateCustomerInfo();

    if (currentErrors.length > 0) {
      alert(`Cannot place order:\n\n${currentErrors.join("\n")}`);
      return;
    }

    if (paymentMethod === "credit" && !dueDate) {
      alert("Please select a due date for the credit order.");
      return;
    }

    if (paymentMethod === "credit" && isDueDateInPast) {
      alert("Due date cannot be in the past.");
      return;
    }

    setIsProcessing(true);
    try {
      await onConfirm(
        paymentMethod,
        paymentMethod === "credit" ? dueDate : null
      );
    } catch (error) {
      console.error("Order confirmation error:", error);
      alert("Failed to place order. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="confirmation-dialog-overlay">
      <div className="confirmation-dialog">
        <div className="dialog-header">
          <FontAwesomeIcon icon={faReceipt} className="header-icon" />
          <h2>Review Your Order</h2>
          <p>Please review your order details before confirming</p>
        </div>

        <div className="dialog-body">
          <div className="order-summary">
            {/* Customer Info Section */}
            <div className="customer-info">
              <div className="info-row">
                <span className="label">Customer:</span>
                <span className={`value ${!customerName ? "missing" : ""}`}>
                  {customerName || "⚠️ Please enter your name"}
                  {!customerName && (
                    <span className="missing-badge">Required</span>
                  )}
                </span>
              </div>

              <div className="info-row">
                <span className="label">Delivery Method:</span>
                <span className={`value delivery-method ${deliveryMethod}`}>
                  <FontAwesomeIcon
                    icon={deliveryMethod === "delivery" ? faTruck : faBoxOpen}
                  />
                  {deliveryMethod === "delivery" ? "Delivery" : "Pickup"}
                </span>
              </div>

              <div className="info-row">
                <span className="label">Phone:</span>
                <span className={`value ${!customerPhone ? "missing" : ""}`}>
                  {customerPhone || "⚠️ Phone number missing"}
                  {!customerPhone && (
                    <span className="missing-badge">Required</span>
                  )}
                  {profileDataLoaded && customerPhone && (
                    <span className="profile-badge" title="From your profile">
                      <FontAwesomeIcon icon={faUser} />
                    </span>
                  )}
                </span>
              </div>

              {deliveryMethod === "delivery" && (
                <div className="info-row">
                  <span className="label">Delivery Address:</span>
                  <span
                    className={`value address-value ${
                      !customerAddress ? "missing" : ""
                    }`}
                  >
                    {customerAddress || "⚠️ Address missing"}
                    {!customerAddress && (
                      <span className="missing-badge">Required</span>
                    )}
                    {profileDataLoaded && customerAddress && (
                      <span className="profile-badge" title="From your profile">
                        <FontAwesomeIcon icon={faUser} />
                      </span>
                    )}
                  </span>
                </div>
              )}

              {/* Validation Messages */}
              {(errors.length > 0 || warnings.length > 0) && (
                <div
                  className={`validation-summary ${
                    errors.length > 0 ? "error" : "warning"
                  }`}
                >
                  <FontAwesomeIcon
                    icon={errors.length > 0 ? faExclamationCircle : faWarning}
                  />
                  <div className="summary-content">
                    <strong>
                      {errors.length > 0 ? "Action Required:" : "Please note:"}
                    </strong>
                    <ul>
                      {errors.map((error, index) => (
                        <li key={`err-${index}`} className="error-item">
                          {error}
                        </li>
                      ))}
                      {warnings.map((warning, index) => (
                        <li key={`warn-${index}`} className="warning-item">
                          {warning}
                        </li>
                      ))}
                    </ul>
                    {errors.length > 0 && onEditProfile && (
                      <button
                        className="update-profile-btn"
                        onClick={onEditProfile}
                      >
                        <FontAwesomeIcon icon={faEdit} /> Update Profile
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Items Section */}
            <div className="items-section">
              <h3>Order Items ({totalItems})</h3>
              <div className="items-list">
                {orderDetails.map((item, index) => (
                  <div key={item.id || index} className="order-item">
                    <div className="item-main-info">
                      <span className="product-name">{item.name}</span>
                      <div className="price-info">
                        <span className="price">
                          ₱{item.discountedPrice.toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <div className="item-controls">
                      <div className="quantity-controls">
                        <button
                          className="quantity-btn minus"
                          onClick={() => handleQuantityChange(item.id, -1)}
                          disabled={item.quantity <= 1}
                        >
                          <FontAwesomeIcon icon={faMinus} />
                        </button>
                        <span className="quantity-display">
                          x{item.quantity}
                        </span>
                        <button
                          className="quantity-btn plus"
                          onClick={() => handleQuantityChange(item.id, 1)}
                        >
                          <FontAwesomeIcon icon={faPlus} />
                        </button>
                      </div>
                      <div className="item-totals">
                        <span className="subtotal">
                          ₱{(item.discountedPrice * item.quantity).toFixed(2)}
                        </span>
                      </div>
                      <button
                        className="remove-btn"
                        onClick={() => handleRemoveItem(item.id)}
                      >
                        <FontAwesomeIcon icon={faTrash} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Payment Section */}
            <div className="payment-section">
              <h3>Payment Method</h3>
              <div className="payment-dropdown-container">
                <button
                  className="payment-dropdown-trigger"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  type="button"
                >
                  <div className="selected-payment-method">
                    <div className="payment-method-icon">
                      <FontAwesomeIcon
                        icon={selectedPaymentMethod.icon}
                        style={{ color: selectedPaymentMethod.color }}
                      />
                    </div>
                    <div className="payment-method-info">
                      <span className="payment-method-name">
                        {selectedPaymentMethod.name}
                      </span>
                      <span className="payment-method-description">
                        {selectedPaymentMethod.description}
                      </span>
                    </div>
                  </div>
                  <FontAwesomeIcon
                    icon={faChevronDown}
                    className={`dropdown-arrow ${isDropdownOpen ? "open" : ""}`}
                  />
                </button>

                {isDropdownOpen && (
                  <div className="payment-dropdown-menu">
                    {paymentMethods.map((method) => (
                      <div
                        key={method.id}
                        className={`payment-dropdown-item ${
                          paymentMethod === method.id ? "selected" : ""
                        }`}
                        onClick={() => handlePaymentMethodChange(method.id)}
                      >
                        <div className="payment-method-icon">
                          <FontAwesomeIcon
                            icon={method.icon}
                            style={{ color: method.color }}
                          />
                        </div>
                        <div className="payment-method-info">
                          <span className="payment-method-name">
                            {method.name}
                          </span>
                        </div>
                        {paymentMethod === method.id && (
                          <div
                            className="payment-checkmark"
                            style={{ color: method.color }}
                          >
                            ✓
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* PAYMENT NOTES - CHEQUE REPLACES GCASH */}
              {paymentMethod === "cheque" && (
                <div
                  className="payment-note"
                  style={{
                    background: "rgba(0, 123, 255, 0.1)",
                    borderColor: "rgba(0, 123, 255, 0.3)",
                    color: "#007bff",
                  }}
                >
                  <FontAwesomeIcon icon={faMoneyCheck} />
                  <span>
                    Please ensure the cheque is prepared for collection upon
                    delivery/pickup.
                  </span>
                </div>
              )}

              {paymentMethod === "credit" && (
                <div className="due-date-section" style={{ marginTop: "1rem" }}>
                  <div
                    className="form-group"
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.5rem",
                    }}
                  >
                    <label
                      htmlFor="dueDate"
                      style={{
                        fontWeight: 600,
                        color: "var(--text-secondary)",
                        display: "flex",
                        alignItems: "center",
                        gap: "0.5rem",
                      }}
                    >
                      <FontAwesomeIcon icon={faCalendarAlt} /> Preferred Due
                      Date:
                    </label>
                    <input
                      id="dueDate"
                      type="date"
                      value={dueDate}
                      onChange={handleDueDateChange}
                      min={new Date().toISOString().split("T")[0]}
                      style={{
                        padding: "0.75rem",
                        borderRadius: "8px",
                        border: isDueDateInPast
                          ? "1px solid #dc3545"
                          : "1px solid var(--border-color)",
                        background: "var(--bg-secondary)",
                        color: "var(--text-primary)",
                      }}
                    />
                    {isDueDateInPast && (
                      <span style={{ color: "#dc3545", fontSize: "0.85rem" }}>
                        Date cannot be in the past
                      </span>
                    )}
                  </div>

                  <div
                    className="payment-note"
                    style={{
                      background: "rgba(253, 126, 20, 0.1)",
                      borderColor: "rgba(253, 126, 20, 0.3)",
                      color: "#d97706",
                      marginTop: "1rem",
                    }}
                  >
                    <FontAwesomeIcon icon={faClock} />
                    <span>
                      <strong>Note:</strong> Order will be marked as "Unpaid"
                      pending approval.
                    </span>
                  </div>
                </div>
              )}

              {paymentMethod === "bank_transfer" && (
                <div className="payment-note bank_transfer">
                  <FontAwesomeIcon icon={faUniversity} />
                  <span>BPI: 1234-5678-90 (Send Proof)</span>
                </div>
              )}
            </div>

            <div className="totals-section">
              {deliveryMethod === "delivery" && (
                <div className="total-row">
                  <span>Delivery Fee:</span>
                  <span>₱50.00</span>
                </div>
              )}
              <div className="total-row grand-total">
                <span>Total Amount:</span>
                <span>₱{finalTotal.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="dialog-footer">
          <button
            className="cancel-btn"
            onClick={onCancel}
            disabled={isProcessing}
          >
            <FontAwesomeIcon icon={faTimesCircle} /> Cancel
          </button>

          <button
            className={`confirm-btn ${paymentMethod} ${
              isProcessing || hasCriticalErrors ? "disabled" : ""
            }`}
            onClick={handleConfirmWithPayment}
            disabled={
              orderDetails.length === 0 || isProcessing || hasCriticalErrors
            }
            style={
              paymentMethod === "credit"
                ? { background: "linear-gradient(135deg, #fd7e14, #d97706)" }
                : {}
            }
          >
            {isProcessing ? (
              <>
                <div className="processing-spinner"></div>Processing...
              </>
            ) : (
              <>
                <FontAwesomeIcon icon={faCheckCircle} />
                {hasCriticalErrors ? "Fix Errors to Order" : "Place Order"}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CustomerOrderConfirmationDialog;
