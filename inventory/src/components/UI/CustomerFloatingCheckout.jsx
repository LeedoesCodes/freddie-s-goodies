// components/UI/CustomerFloatingCheckout.jsx
import React, { useContext } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faShoppingCart,
  faTag,
  faUser,
} from "@fortawesome/free-solid-svg-icons";
import { AuthContext } from "../../context/AuthContext.jsx";
import "./FloatingCheckout.scss";

export default function CustomerFloatingCheckout({
  totalItems,
  totalAmount,
  cartItems,
  onCheckout,
  onCancelOrder,
  onQuantityChange,
  onRemoveItem,
}) {
  const { user } = useContext(AuthContext);

  // Get the customer's display name or email
  const getCustomerName = () => {
    if (user) {
      return user.displayName || user.email?.split("@")[0] || "Customer";
    }
    return "Customer";
  };

  // Calculate total savings (if you have original prices)
  const totalSavings = cartItems.reduce((total, item) => {
    return total + (item.price - item.discountedPrice) * item.quantity;
  }, 0);

  return (
    <div className="floating-checkout">
      <div className="checkout-content">
        <div className="checkout-summary">
          <div className="summary-info">
            <div className="summary-row">
              <FontAwesomeIcon icon={faShoppingCart} />
              <span className="total-items">{totalItems} items</span>
              <span className="total-amount">₱{totalAmount.toFixed(2)}</span>
            </div>

            {totalSavings > 0 && (
              <div className="savings-info">
                <FontAwesomeIcon icon={faTag} />
                <span className="savings-amount">
                  You save: ₱{totalSavings.toFixed(2)}
                </span>
              </div>
            )}

            {/* Customer Section - Auto-populated */}
            <div className="customer-section">
              <div className="customer-info-readonly">
                <div className="customer-label">
                  <FontAwesomeIcon icon={faUser} />
                  <span>Your Account</span>
                </div>
                <div className="customer-name">{getCustomerName()}</div>
                {user?.email && (
                  <div className="customer-email">{user.email}</div>
                )}
                {totalSavings > 0 && (
                  <div className="discount-active-badge">
                    🎉 Your member discounts are applied
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="checkout-actions">
            <button
              className="checkout-btn"
              onClick={onCheckout}
              disabled={cartItems.length === 0}
            >
              Place Order
            </button>

            {/* Cancel Order Button - Only show if there are items */}
            {cartItems.length > 0 && (
              <button className="cancel-order-btn" onClick={onCancelOrder}>
                Clear Cart
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
