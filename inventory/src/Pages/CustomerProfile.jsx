import React, { useState, useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "../Firebase/firebase.js";
import avatar from "../assets/images/avatar-default.png";
import "../styles/CustomerProfile.scss";
import ConfirmModal from "../components/UI/ConfirmModal.jsx";
import { AuthContext } from "../context/AuthContext.jsx";
// 1. ADDED IMPORT HERE
import UserAccountDeletion from "../components/UI/UserAccountDeletion.jsx";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faUser,
  faEnvelope,
  faPhone,
  faMapMarkerAlt,
  faCalendar,
  faSignOutAlt,
  faSync,
  faEdit,
  faSave,
  faTimes,
  faExclamationCircle,
  faCheckCircle,
  faInfoCircle,
  faShoppingCart,
} from "@fortawesome/free-solid-svg-icons";
import { faGoogle } from "@fortawesome/free-brands-svg-icons";

export default function Profile() {
  const navigate = useNavigate();
  const { user, logout, role } = useContext(AuthContext);
  const [showConfirm, setShowConfirm] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Customer info fields for orders
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState("pickup");

  // Validation state
  const [validationErrors, setValidationErrors] = useState({});
  const [showOrderInfoWarning, setShowOrderInfoWarning] = useState(false);

  useEffect(() => {
    const fetchUserData = async () => {
      if (!user?.uid) {
        navigate("/");
        return;
      }

      try {
        const userDoc = await getDoc(doc(db, "users", user.uid));
        if (userDoc.exists()) {
          const data = userDoc.data();
          setUserData(data);

          // Set customer info fields from user data
          setCustomerName(data.displayName || user.displayName || "");
          setCustomerEmail(data.email || user.email || "");
          setCustomerPhone(data.phone || "");
          setCustomerAddress(data.address || "");
          setOrderNotes(data.orderNotes || "");
          setDeliveryMethod(data.deliveryMethod || "pickup");

          // Check if profile is incomplete for orders
          validateProfile(data);
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [user?.uid, navigate]);

  const validateProfile = (data = null) => {
    const errors = {};
    const profileData = data || userData;

    if (!profileData) return errors;

    // Check for required order information
    if (!profileData.displayName || profileData.displayName.trim() === "") {
      errors.name = "Full name is required for orders";
    }

    if (profileData.deliveryMethod === "delivery") {
      if (!profileData.address || profileData.address.trim() === "") {
        errors.address = "Delivery address is required for delivery orders";
      }
      if (!profileData.phone || profileData.phone.trim() === "") {
        errors.phone = "Phone number is required for delivery orders";
      }
    } else if (!profileData.phone || profileData.phone.trim() === "") {
      errors.phone = "Phone number is recommended for order updates";
    }

    setValidationErrors(errors);
    setShowOrderInfoWarning(Object.keys(errors).length > 0);

    return errors;
  };

  const handleLogoutClick = () => setShowConfirm("logout");
  const confirmLogout = async () => {
    await logout();
    setShowConfirm(null);
    navigate("/");
  };

  const toggleEditMode = () => {
    setIsEditing(!isEditing);
    if (saveSuccess) {
      setSaveSuccess(false);
    }

    // Validate current data when entering edit mode
    if (!isEditing) {
      validateAllFields();
    }
  };

  // --- RELAXED VALIDATION FOR REAL-TIME TYPING ---
  const validateField = (field, value) => {
    const errors = { ...validationErrors };

    switch (field) {
      case "customerName":
        if (!value || value.trim() === "") {
          errors.name = "Full name is required";
        } else {
          delete errors.name;
        }
        break;

      case "customerPhone":
        if (!value || value.trim() === "") {
          errors.phone = "Phone number is required";
        } else {
          delete errors.phone;
        }
        break;

      case "customerAddress":
        if (deliveryMethod === "delivery") {
          if (!value || value.trim() === "") {
            errors.address = "Delivery address is required";
          } else {
            delete errors.address;
          }
        } else {
          // If Pickup, immediately remove any address errors
          delete errors.address;
        }
        break;

      default:
        break;
    }

    setValidationErrors(errors);
    return errors;
  };

  // --- RELAXED VALIDATION FOR SAVING ---
  const validateAllFields = () => {
    const errors = {};

    // 1. Name Validation (Relaxed: just checks if empty)
    if (!customerName || customerName.trim() === "") {
      errors.name = "Full name is required";
    }

    // 2. Phone Validation (Relaxed: just checks if empty)
    if (!customerPhone || customerPhone.trim() === "") {
      errors.phone = "Phone number is required";
    }

    // 3. Address Validation (Relaxed: Only checks if empty IF delivery is selected)
    if (deliveryMethod === "delivery") {
      if (!customerAddress || customerAddress.trim() === "") {
        errors.address = "Delivery address is required";
      }
    }

    return errors;
  };

  const saveCustomerInfo = async () => {
    if (!user?.uid) return;

    // Validate all fields before saving
    const allErrors = validateAllFields();

    if (Object.keys(allErrors).length > 0) {
      // Update validation errors state to show them in UI
      setValidationErrors(allErrors);
      alert("Please fix the errors in the form before saving.");
      return;
    }

    setIsSaving(true);
    try {
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, {
        // Keep existing data and update customer info
        displayName: customerName.trim() || userData?.displayName,
        phone: customerPhone.trim(),
        address: customerAddress.trim(),
        orderNotes: orderNotes.trim(),
        deliveryMethod: deliveryMethod,
        profileComplete: true, // Mark profile as complete
        // Update the timestamp
        updatedAt: new Date(),
      });

      // Update local userData
      setUserData((prev) => ({
        ...prev,
        displayName: customerName.trim() || prev?.displayName,
        phone: customerPhone.trim(),
        address: customerAddress.trim(),
        orderNotes: orderNotes.trim(),
        deliveryMethod: deliveryMethod,
        profileComplete: true,
      }));

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      setIsEditing(false);
      setShowOrderInfoWarning(false);

      // Navigate back to orders page after successful save
      setTimeout(() => {
        navigate("/customer-orders");
      }, 1500);
    } catch (error) {
      console.error("Error saving customer info:", error);
      alert("Failed to save customer information. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const cancelEdit = () => {
    // Reset fields to original user data
    if (userData) {
      setCustomerName(userData.displayName || user.displayName || "");
      setCustomerPhone(userData.phone || "");
      setCustomerAddress(userData.address || "");
      setOrderNotes(userData.orderNotes || "");
      setDeliveryMethod(userData.deliveryMethod || "pickup");
    }
    setIsEditing(false);
    setSaveSuccess(false);
    setValidationErrors({});
  };

  const handleFieldChange = (field, value) => {
    switch (field) {
      case "customerName":
        setCustomerName(value);
        validateField("customerName", value);
        break;
      case "customerPhone":
        setCustomerPhone(value);
        validateField("customerPhone", value);
        break;
      case "customerAddress":
        setCustomerAddress(value);
        validateField("customerAddress", value);
        break;
      case "orderNotes":
        setOrderNotes(value);
        break;
      case "deliveryMethod":
        setDeliveryMethod(value);
        // Re-validate address and phone when delivery method changes
        // Using timeout to ensure state updates first
        setTimeout(() => {
          if (value === "pickup") {
            // If switched to pickup, force clear address error
            const errors = { ...validationErrors };
            delete errors.address;
            setValidationErrors(errors);
          } else {
            // If switched to delivery, re-validate
            validateField("customerAddress", customerAddress);
          }
        }, 100);
        break;
      default:
        break;
    }
  };

  const getRoleDisplayName = (role) => {
    const roleMap = {
      admin: "Administrator",
      approved: "Employee",
      customer: "Customer",
      pending: "Pending Approval",
      owner: "Owner",
      employee: "Employee",
      manager: "Manager",
    };
    return roleMap[role] || "User";
  };

  // Check if user is a Google user
  const isGoogleUser = user?.providerData?.some(
    (provider) => provider.providerId === "google.com"
  );

  // Check if user is a customer who needs order info
  const isCustomer = role === "customer";

  // Get the profile picture URL
  const getProfilePicture = () => {
    if (isGoogleUser && user?.photoURL) {
      return user.photoURL;
    }
    return userData?.photoURL || avatar;
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className={`profile-page`}>
          <div className="profile-content">
            <div className="loading">
              <FontAwesomeIcon icon={faSync} className="spinning" />
              Loading profile...
            </div>
          </div>
        </div>
      </div>
    );
  }

  const profilePicture = getProfilePicture();

  return (
    <div className="page-container">
      <div className={`profile-page`}>
        <div className="profile-content">
          <div className="profile-header">
            <div className="header-left">
              <h1>My Profile</h1>
            </div>
            <div className="header-right">
              {isCustomer && (
                <button
                  className={`edit-toggle-btn ${isEditing ? "editing" : ""}`}
                  onClick={isEditing ? cancelEdit : toggleEditMode}
                  disabled={isSaving}
                >
                  <FontAwesomeIcon icon={isEditing ? faTimes : faEdit} />
                  {isEditing ? "Cancel" : "Edit Profile"}
                </button>
              )}
            </div>
          </div>

          <div className="profile-grid">
            {/* Profile Card */}
            <div className="profile-card">
              <div className="avatar-section">
                <div className="avatar-wrapper">
                  <img
                    src={profilePicture}
                    alt="User Avatar"
                    className="profile-avatar"
                    onError={(e) => {
                      e.target.src = avatar;
                    }}
                  />
                  <div className={`status-indicator status-active`}>
                    <FontAwesomeIcon icon={faUser} />
                  </div>
                </div>

                {/* Google User Badge */}
                {isGoogleUser && (
                  <div className="google-badge" style={{ marginTop: "10px" }}>
                    <FontAwesomeIcon icon={faGoogle} />
                    <span>Google Account</span>
                  </div>
                )}
              </div>

              {saveSuccess && (
                <div className="save-success-message">
                  <FontAwesomeIcon icon={faCheckCircle} />
                  <div>
                    <strong>Profile updated successfully!</strong>
                    <small>Redirecting to orders page...</small>
                  </div>
                </div>
              )}

              {isEditing ? (
                <div className="edit-form">
                  <div className="form-section-header">
                    <h3>
                      <FontAwesomeIcon icon={faShoppingCart} />
                      Order Information
                    </h3>
                    <p className="form-help-text">
                      This information will be used when placing orders.
                      Required fields are marked with *.
                    </p>
                  </div>

                  <div className="form-group">
                    <label htmlFor="customerName">
                      Full Name *
                      <small>For order identification and delivery</small>
                    </label>
                    <input
                      type="text"
                      id="customerName"
                      value={customerName}
                      onChange={(e) =>
                        handleFieldChange("customerName", e.target.value)
                      }
                      placeholder="John Doe"
                      className={`form-input ${
                        validationErrors.name ? "error" : ""
                      }`}
                      disabled={isSaving}
                    />
                    {validationErrors.name && (
                      <span className="field-error">
                        <FontAwesomeIcon icon={faExclamationCircle} />
                        {validationErrors.name}
                      </span>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="customerEmail">
                      Email Address
                      <small>For order updates and receipts</small>
                    </label>
                    <input
                      type="email"
                      id="customerEmail"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="customer@example.com"
                      className="form-input disabled"
                      disabled={true}
                      title="Email cannot be changed"
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="customerPhone">
                      Phone Number *<small>Required for updates</small>
                    </label>
                    <input
                      type="tel"
                      id="customerPhone"
                      value={customerPhone}
                      onChange={(e) =>
                        handleFieldChange("customerPhone", e.target.value)
                      }
                      placeholder="0912 345 6789"
                      className={`form-input ${
                        validationErrors.phone ? "error" : ""
                      }`}
                      disabled={isSaving}
                    />
                    {validationErrors.phone && (
                      <span className="field-error">
                        <FontAwesomeIcon icon={faExclamationCircle} />
                        {validationErrors.phone}
                      </span>
                    )}
                  </div>

                  {/* Delivery Method Preference */}
                  <div className="form-group">
                    <label>
                      Preferred Delivery Method *
                      <small>Default method for orders</small>
                    </label>
                    <div className="delivery-method-options">
                      <label
                        className={`delivery-option ${
                          deliveryMethod === "pickup" ? "selected" : ""
                        }`}
                      >
                        <input
                          type="radio"
                          name="deliveryMethod"
                          value="pickup"
                          checked={deliveryMethod === "pickup"}
                          onChange={(e) =>
                            handleFieldChange("deliveryMethod", e.target.value)
                          }
                          disabled={isSaving}
                        />
                        <div className="option-content">
                          <FontAwesomeIcon icon={faMapMarkerAlt} />
                          <div>
                            <span className="option-title">Pickup</span>
                            <small>Pick up at our store</small>
                          </div>
                        </div>
                      </label>

                      <label
                        className={`delivery-option ${
                          deliveryMethod === "delivery" ? "selected" : ""
                        }`}
                      >
                        <input
                          type="radio"
                          name="deliveryMethod"
                          value="delivery"
                          checked={deliveryMethod === "delivery"}
                          onChange={(e) =>
                            handleFieldChange("deliveryMethod", e.target.value)
                          }
                          disabled={isSaving}
                        />
                        <div className="option-content">
                          <FontAwesomeIcon icon={faMapMarkerAlt} />
                          <div>
                            <span className="option-title">Delivery</span>
                            <small>We'll deliver to you</small>
                          </div>
                        </div>
                      </label>
                    </div>
                  </div>

                  {deliveryMethod === "delivery" && (
                    <div className="form-group">
                      <label htmlFor="customerAddress">
                        Delivery Address *
                        <small>Complete address including landmarks</small>
                      </label>
                      <textarea
                        id="customerAddress"
                        value={customerAddress}
                        onChange={(e) =>
                          handleFieldChange("customerAddress", e.target.value)
                        }
                        placeholder="123 Main Street, Barangay, City, Province"
                        rows="3"
                        className={`form-textarea ${
                          validationErrors.address ? "error" : ""
                        }`}
                        disabled={isSaving}
                      />
                      {validationErrors.address && (
                        <span className="field-error">
                          <FontAwesomeIcon icon={faExclamationCircle} />
                          {validationErrors.address}
                        </span>
                      )}
                      <small className="field-hint">
                        Include street, barangay, city, and province
                      </small>
                    </div>
                  )}

                  <div className="form-group">
                    <label htmlFor="orderNotes">
                      Order Notes Preference
                      <small>Default notes for your orders (optional)</small>
                    </label>
                    <textarea
                      id="orderNotes"
                      value={orderNotes}
                      onChange={(e) =>
                        handleFieldChange("orderNotes", e.target.value)
                      }
                      placeholder="e.g., Leave at gate, Call before delivery, Special packaging..."
                      rows="3"
                      className="form-textarea"
                      disabled={isSaving}
                    />
                  </div>

                  <div className="form-actions">
                    <button
                      className="cancel-btn"
                      onClick={cancelEdit}
                      disabled={isSaving}
                    >
                      <FontAwesomeIcon icon={faTimes} />
                      Cancel
                    </button>
                    <button
                      className="save-btn"
                      onClick={saveCustomerInfo}
                      disabled={
                        isSaving ||
                        Object.keys(validationErrors).length > 0 ||
                        !customerName.trim() ||
                        !customerPhone.trim() ||
                        (deliveryMethod === "delivery" &&
                          !customerAddress.trim())
                      }
                    >
                      {isSaving ? (
                        <>
                          <FontAwesomeIcon icon={faSync} className="spinning" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <FontAwesomeIcon icon={faSave} />
                          Save & Return to Orders
                        </>
                      )}
                    </button>
                  </div>

                  <div className="form-help-box">
                    <FontAwesomeIcon icon={faInfoCircle} />
                    <div>
                      <strong>Why is this information required?</strong>
                      <p>
                        • Name and phone are required for all orders
                        <br />
                        • Address is required for delivery orders
                        <br />• This ensures smooth order processing and
                        delivery
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="profile-info">
                  <div className="profile-header-info">
                    <h2 className="profile-name">
                      {customerName ||
                        userData?.displayName ||
                        user?.displayName ||
                        "No Name Set"}
                    </h2>
                    <span className={`status-badge status-active`}>Active</span>
                  </div>
                  <p className="profile-role">
                    <FontAwesomeIcon icon={faUser} />
                    {getRoleDisplayName(role)}
                  </p>

                  <div className="contact-info">
                    <div className="contact-item">
                      <FontAwesomeIcon icon={faEnvelope} />
                      <span>{customerEmail || user?.email}</span>
                    </div>

                    <div className="contact-item">
                      <FontAwesomeIcon icon={faPhone} />
                      <span>{customerPhone || "Not provided"}</span>
                      {!customerPhone && (
                        <span className="missing-badge">
                          Required for orders
                        </span>
                      )}
                    </div>

                    <div className="contact-item">
                      <FontAwesomeIcon icon={faMapMarkerAlt} />
                      <span>{customerAddress || "Not provided"}</span>
                      {!customerAddress && deliveryMethod === "delivery" && (
                        <span className="missing-badge">
                          Required for delivery
                        </span>
                      )}
                    </div>

                    <div className="contact-item">
                      <FontAwesomeIcon icon={faMapMarkerAlt} />
                      <span>
                        Preferred:{" "}
                        {deliveryMethod === "delivery" ? "Delivery" : "Pickup"}
                      </span>
                    </div>

                    {orderNotes && (
                      <div className="contact-item">
                        <FontAwesomeIcon icon={faEdit} />
                        <span>Order Notes: {orderNotes}</span>
                      </div>
                    )}

                    {userData?.createdAt && (
                      <div className="contact-item">
                        <FontAwesomeIcon icon={faCalendar} />
                        <span>
                          Member since:{" "}
                          {userData.createdAt.toDate().toLocaleDateString()}
                        </span>
                      </div>
                    )}
                  </div>

                  {isCustomer && (
                    <div className="customer-order-info">
                      <h4>
                        <FontAwesomeIcon icon={faShoppingCart} />
                        Order Information Status
                      </h4>
                      <div className="status-checklist">
                        <div
                          className={`status-item ${
                            customerName ? "complete" : "incomplete"
                          }`}
                        >
                          {customerName ? (
                            <FontAwesomeIcon icon={faCheckCircle} />
                          ) : (
                            <FontAwesomeIcon icon={faExclamationCircle} />
                          )}
                          <span>
                            Full Name:{" "}
                            {customerName ? "Complete ✓" : "Required"}
                          </span>
                        </div>
                        <div
                          className={`status-item ${
                            customerPhone ? "complete" : "incomplete"
                          }`}
                        >
                          {customerPhone ? (
                            <FontAwesomeIcon icon={faCheckCircle} />
                          ) : (
                            <FontAwesomeIcon icon={faExclamationCircle} />
                          )}
                          <span>
                            Phone Number:{" "}
                            {customerPhone ? "Complete ✓" : "Required"}
                          </span>
                        </div>
                        <div
                          className={`status-item ${
                            deliveryMethod === "delivery"
                              ? customerAddress
                                ? "complete"
                                : "incomplete"
                              : "optional"
                          }`}
                        >
                          {deliveryMethod === "delivery" ? (
                            customerAddress ? (
                              <FontAwesomeIcon icon={faCheckCircle} />
                            ) : (
                              <FontAwesomeIcon icon={faExclamationCircle} />
                            )
                          ) : (
                            <FontAwesomeIcon icon={faInfoCircle} />
                          )}
                          <span>
                            Delivery Address:{" "}
                            {deliveryMethod === "delivery"
                              ? customerAddress
                                ? "Complete ✓"
                                : "Required for delivery"
                              : "Not needed for pickup"}
                          </span>
                        </div>
                      </div>
                      {showOrderInfoWarning && (
                        <div className="completion-warning">
                          <FontAwesomeIcon icon={faExclamationCircle} />
                          <p>
                            Complete all required information to place orders.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Actions Card */}
            <div className="actions-card">
              <h3>Account Actions</h3>
              <div className="button-group">
                <button className="logout-btn" onClick={handleLogoutClick}>
                  <FontAwesomeIcon icon={faSignOutAlt} />
                  Logout
                </button>
                {/* 2. ADDED COMPONENT HERE */}
                <UserAccountDeletion user={user} />
              </div>

              <div className="account-info">
                <h4>Account Information</h4>
                <div className="info-item">
                  <span>User ID:</span>
                  <code>{user?.uid?.substring(0, 8)}...</code>
                </div>
                <div className="info-item">
                  <span>Role:</span>
                  <span>{getRoleDisplayName(role)}</span>
                </div>
                <div className="info-item">
                  <span>Account Type:</span>
                  <span>
                    {isGoogleUser ? "Google Account" : "Email/Password"}
                  </span>
                </div>
                <div className="info-item">
                  <span>Account Status:</span>
                  <span className="status-active">Active</span>
                </div>
                <div className="info-item">
                  <span>Member Since:</span>
                  <span className="stat-date">
                    {userData?.createdAt
                      ?.toDate?.()
                      ?.toLocaleDateString("en-US", {
                        month: "long",
                        year: "numeric",
                      }) || "N/A"}
                  </span>
                </div>

                {/* Customer-specific info */}
                {isCustomer && (
                  <>
                    <div className="info-item">
                      <span>Order Preferences:</span>
                      <span>
                        {deliveryMethod === "delivery" ? "Delivery" : "Pickup"}
                      </span>
                    </div>
                    <div className="info-item">
                      <span>Contact Info:</span>
                      <span>
                        {customerPhone ? "Provided ✓" : "Not provided ❌"}
                      </span>
                    </div>
                    <div className="info-item">
                      <span>Address:</span>
                      <span>
                        {customerAddress ? "Provided ✓" : "Not provided"}
                        {!customerAddress &&
                          deliveryMethod === "delivery" &&
                          " ❌"}
                      </span>
                    </div>
                    <div className="info-item">
                      <span>Profile Status:</span>
                      <span
                        className={
                          showOrderInfoWarning
                            ? "status-warning"
                            : "status-complete"
                        }
                      >
                        {showOrderInfoWarning
                          ? "Incomplete for orders"
                          : "Ready for orders"}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Logout Confirmation Modal */}
        {showConfirm === "logout" && (
          <ConfirmModal
            message="Are you sure you want to log out?"
            onConfirm={confirmLogout}
            onCancel={() => setShowConfirm(null)}
          />
        )}
      </div>
    </div>
  );
}
