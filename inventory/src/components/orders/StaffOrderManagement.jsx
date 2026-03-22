import React, { useState, useEffect } from "react";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../../Firebase/firebase";
import "./StaffOrderManagement.scss";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCheck,
  faTimes,
  faClock,
  faClipboardList,
  faCheckDouble,
  faSpinner,
  faBoxOpen,
  faTruck,
  faBuilding,
  faMapMarkerAlt,
  faPhone,
  faUser,
  faEdit,
  faShippingFast,
} from "@fortawesome/free-solid-svg-icons";

export default function StaffOrderManagement() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("active");
  const [editingOrderId, setEditingOrderId] = useState(null);

  // Local state for the delivery form
  const [deliveryInfo, setDeliveryInfo] = useState({
    address: "",
    phone: "",
    riderName: "",
  });

  // Real-time listener
  useEffect(() => {
    const ordersQuery = query(
      collection(db, "orders"),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(ordersQuery, (snapshot) => {
      const ordersData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setOrders(ordersData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Update Status Function
  const updateStatus = async (orderId, newStatus, deliveryData = null) => {
    try {
      const orderRef = doc(db, "orders", orderId);
      const updateData = {
        status: newStatus,
        updatedAt: new Date(),
      };

      if (newStatus === "out-for-delivery") {
        updateData.deliveryStartTime = new Date();
        if (deliveryData) {
          updateData.deliveryInfo = deliveryData;
        }
      }

      if (newStatus === "delivered") {
        updateData.deliveryCompletedTime = new Date();
      }

      await updateDoc(orderRef, updateData);
      setEditingOrderId(null);
      setDeliveryInfo({ address: "", phone: "", riderName: "" });
    } catch (error) {
      console.error("Error updating status:", error);
      alert("Failed to update status");
    }
  };

  const startEditingDelivery = (order) => {
    setEditingOrderId(order.id);
    setDeliveryInfo({
      address: order.deliveryInfo?.address || order.customerAddress || "",
      phone: order.deliveryInfo?.phone || order.customerPhone || "",
      riderName: order.deliveryInfo?.riderName || "",
    });
  };

  const cancelEditing = () => {
    setEditingOrderId(null);
    setDeliveryInfo({ address: "", phone: "", riderName: "" });
  };

  // Formatters
  const formatTime = (timestamp) => {
    if (!timestamp) return "";
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const formatDateTime = (timestamp) => {
    if (!timestamp) return "";
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const calculateDeliveryTime = (startTime) => {
    if (!startTime) return "";
    const start = startTime.toDate ? startTime.toDate() : new Date(startTime);
    const now = new Date();
    const diffMinutes = Math.floor((now - start) / (1000 * 60));

    if (diffMinutes < 60) {
      return `${diffMinutes} min ago`;
    } else {
      const hours = Math.floor(diffMinutes / 60);
      const minutes = diffMinutes % 60;
      return `${hours}h ${minutes}m ago`;
    }
  };

  const filteredOrders = orders.filter((order) => {
    const status = order.status || "pending";
    if (filterStatus === "active") {
      return ["pending", "preparing", "ready", "out-for-delivery"].includes(
        status
      );
    } else if (filterStatus === "completed") {
      return status === "completed" || status === "delivered";
    } else if (filterStatus === "cancelled") {
      return status === "cancelled";
    }
    return true;
  });

  const renderStatusBadge = (status) => {
    switch (status) {
      case "pending":
        return <span className="status-badge pending">New Order</span>;
      case "preparing":
        return <span className="status-badge preparing">Processing</span>;
      case "ready":
        return <span className="status-badge ready">Ready to Ship</span>;
      case "out-for-delivery":
        return (
          <span className="status-badge out-for-delivery">In Transit</span>
        );
      case "delivered":
        return <span className="status-badge delivered">Delivered</span>;
      case "completed":
        return <span className="status-badge completed">Fulfilled</span>;
      case "cancelled":
        return <span className="status-badge cancelled">Cancelled</span>;
      default:
        return <span className="status-badge">{status}</span>;
    }
  };

  const renderDeliveryInfo = (order) => {
    const isEditing = editingOrderId === order.id;

    if (isEditing) {
      return (
        <div className="delivery-info editing">
          <h4>
            <FontAwesomeIcon icon={faTruck} /> Shipping Details
          </h4>

          <div className="form-group">
            <label>
              <FontAwesomeIcon icon={faMapMarkerAlt} /> Address
            </label>
            <input
              type="text"
              value={deliveryInfo.address}
              onChange={(e) =>
                setDeliveryInfo({ ...deliveryInfo, address: e.target.value })
              }
              placeholder="Enter delivery address"
            />
          </div>

          <div className="form-group">
            <label>
              <FontAwesomeIcon icon={faPhone} /> Contact
            </label>
            <input
              type="text"
              value={deliveryInfo.phone}
              onChange={(e) =>
                setDeliveryInfo({ ...deliveryInfo, phone: e.target.value })
              }
              placeholder="Customer phone number"
            />
          </div>

          <div className="form-group">
            <label>
              <FontAwesomeIcon icon={faUser} /> Driver/Courier
            </label>
            <input
              type="text"
              value={deliveryInfo.riderName}
              onChange={(e) =>
                setDeliveryInfo({ ...deliveryInfo, riderName: e.target.value })
              }
              placeholder="Driver's name (optional)"
            />
          </div>

          <div className="edit-actions">
            {/* THIS IS THE WORKING DISPATCH BUTTON INSIDE THE FORM */}
            <button
              className="btn-save"
              onClick={() =>
                updateStatus(order.id, "out-for-delivery", deliveryInfo)
              }
              disabled={!deliveryInfo.address || !deliveryInfo.phone}
            >
              <FontAwesomeIcon icon={faShippingFast} /> Dispatch
            </button>
            <button className="btn-cancel" onClick={cancelEditing}>
              Cancel
            </button>
          </div>
        </div>
      );
    }

    // View Mode
    if (order.deliveryInfo || order.status === "out-for-delivery") {
      return (
        <div className="delivery-info">
          <h4>
            <FontAwesomeIcon icon={faTruck} /> Shipping Details
          </h4>
          {order.deliveryInfo && (
            <>
              <div className="info-row">
                <span className="label">
                  <FontAwesomeIcon icon={faMapMarkerAlt} /> Address:
                </span>
                <span className="value">{order.deliveryInfo.address}</span>
              </div>
              <div className="info-row">
                <span className="label">
                  <FontAwesomeIcon icon={faPhone} /> Phone:
                </span>
                <span className="value">{order.deliveryInfo.phone}</span>
              </div>
              {order.deliveryInfo.riderName && (
                <div className="info-row">
                  <span className="label">
                    <FontAwesomeIcon icon={faUser} /> Courier:
                  </span>
                  <span className="value">{order.deliveryInfo.riderName}</span>
                </div>
              )}
            </>
          )}

          {order.deliveryStartTime && (
            <div className="info-row">
              <span className="label">Dispatched:</span>
              <span className="value">
                {formatDateTime(order.deliveryStartTime)}
                {order.status === "out-for-delivery" && (
                  <span className="delivery-timer">
                    ({calculateDeliveryTime(order.deliveryStartTime)})
                  </span>
                )}
              </span>
            </div>
          )}

          {order.deliveryCompletedTime && (
            <div className="info-row">
              <span className="label">Arrived:</span>
              <span className="value">
                {formatDateTime(order.deliveryCompletedTime)}
              </span>
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  const renderDeliveryTracker = (order) => {
    if (!["ready", "out-for-delivery", "delivered"].includes(order.status))
      return null;

    const steps = [
      { status: "ready", label: "Packed", icon: faBoxOpen },
      { status: "out-for-delivery", label: "In Transit", icon: faTruck },
      { status: "delivered", label: "Arrived", icon: faBuilding },
    ];

    const currentIndex = steps.findIndex(
      (step) => step.status === order.status
    );
    const isDelivered = order.status === "delivered";

    return (
      <div className="delivery-tracker">
        {steps.map((step, index) => (
          <div
            key={step.status}
            className={`tracker-step ${index <= currentIndex ? "active" : ""} ${
              isDelivered ? "completed" : ""
            }`}
          >
            <div className="step-icon">
              <FontAwesomeIcon icon={step.icon} />
            </div>
            <div className="step-label">{step.label}</div>
            {index < steps.length - 1 && <div className="step-connector"></div>}
          </div>
        ))}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="staff-loading">
        <FontAwesomeIcon icon={faSpinner} spin size="2x" />
        <p>Loading Dashboard...</p>
      </div>
    );
  }

  return (
    <div className="staff-management-container">
      <div className="management-header">
        <div className="header-titles">
          <h3>Fulfillment Dashboard</h3>
          <p>Manage inventory dispatch and deliveries</p>
        </div>
        <div className="status-filters">
          <button
            className={filterStatus === "active" ? "active" : ""}
            onClick={() => setFilterStatus("active")}
          >
            Active Orders
          </button>
          <button
            className={filterStatus === "completed" ? "active" : ""}
            onClick={() => setFilterStatus("completed")}
          >
            History
          </button>
          <button
            className={filterStatus === "cancelled" ? "active" : ""}
            onClick={() => setFilterStatus("cancelled")}
          >
            Cancelled
          </button>
        </div>
      </div>

      <div className="orders-grid">
        {filteredOrders.length === 0 ? (
          <div className="no-orders">
            <FontAwesomeIcon icon={faClipboardList} size="3x" />
            <p>No orders found in {filterStatus} tab.</p>
          </div>
        ) : (
          filteredOrders.map((order) => {
            // Determine if this specific order is being edited
            const isEditing = editingOrderId === order.id;

            return (
              <div key={order.id} className={`order-card ${order.status}`}>
                <div className="card-header">
                  <div className="customer-info">
                    <span className="customer-name">
                      {order.customerName || "Guest User"}
                      {order.deliveryInfo?.riderName && (
                        <span className="rider-indicator">
                          <FontAwesomeIcon icon={faTruck} />{" "}
                          {order.deliveryInfo.riderName}
                        </span>
                      )}
                    </span>
                    <span className="order-time">
                      <FontAwesomeIcon icon={faClock} />{" "}
                      {formatTime(order.createdAt)} • ID:{" "}
                      {order.id.slice(0, 6).toUpperCase()}
                    </span>
                  </div>
                  {renderStatusBadge(order.status)}
                </div>

                {renderDeliveryTracker(order)}

                <div className="card-items">
                  {order.items.map((item, index) => (
                    <div key={index} className="order-item">
                      <span className="qty">x{item.quantity}</span>
                      <span className="name">{item.name}</span>
                      <span className="price">₱{item.subtotal.toFixed(2)}</span>
                    </div>
                  ))}
                </div>

                {/* This renders the form if isEditing is true */}
                {renderDeliveryInfo(order)}

                <div className="card-footer">
                  <div className="total">
                    Total: ₱{order.totalAmount.toFixed(2)}
                    {order.paymentMethod === "credit" && (
                      <span className="credit-badge">Paid (Credit)</span>
                    )}
                  </div>

                  {/* HIDE ACTIONS IF EDITING TO AVOID DUPLICATE BUTTONS */}
                  {!isEditing && (
                    <div className="actions">
                      {(!order.status || order.status === "pending") && (
                        <>
                          <button
                            className="btn-cancel"
                            onClick={() => {
                              if (window.confirm("Reject this order?"))
                                updateStatus(order.id, "cancelled");
                            }}
                          >
                            <FontAwesomeIcon icon={faTimes} /> Reject
                          </button>
                          <button
                            className="btn-accept"
                            onClick={() => updateStatus(order.id, "preparing")}
                          >
                            <FontAwesomeIcon icon={faClipboardList} /> Process
                          </button>
                        </>
                      )}

                      {order.status === "preparing" && (
                        <button
                          className="btn-ready"
                          onClick={() => updateStatus(order.id, "ready")}
                        >
                          <FontAwesomeIcon icon={faBoxOpen} /> Mark Packed
                        </button>
                      )}

                      {order.status === "ready" && (
                        <>
                          <button
                            className="btn-edit-delivery"
                            onClick={() => startEditingDelivery(order)}
                          >
                            <FontAwesomeIcon icon={faEdit} />{" "}
                            {order.deliveryInfo
                              ? "Edit Shipping"
                              : "Add Shipping"}
                          </button>

                          <button
                            className="btn-out-for-delivery"
                            onClick={() => {
                              // If info exists, dispatch immediately
                              if (
                                order.deliveryInfo &&
                                order.deliveryInfo.address &&
                                order.deliveryInfo.phone
                              ) {
                                updateStatus(order.id, "out-for-delivery");
                              } else {
                                // If info missing, open form
                                startEditingDelivery(order);
                              }
                            }}
                          >
                            <FontAwesomeIcon icon={faShippingFast} /> Dispatch
                          </button>
                        </>
                      )}

                      {order.status === "out-for-delivery" && (
                        <>
                          <button
                            className="btn-edit-delivery"
                            onClick={() => startEditingDelivery(order)}
                          >
                            <FontAwesomeIcon icon={faEdit} /> Edit Info
                          </button>
                          <button
                            className="btn-delivered"
                            onClick={() => {
                              if (
                                window.confirm("Confirm delivery completion?")
                              )
                                updateStatus(order.id, "delivered");
                            }}
                          >
                            <FontAwesomeIcon icon={faCheckDouble} /> Confirm
                            Delivery
                          </button>
                        </>
                      )}

                      {order.status === "ready" && !order.deliveryInfo && (
                        <button
                          className="btn-complete"
                          onClick={() => updateStatus(order.id, "completed")}
                        >
                          <FontAwesomeIcon icon={faCheck} /> Complete (Pickup)
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
