// components/UI/CustomerSidebar.jsx - UPDATED WITH DASHBOARD LINK
import React from "react";
import { NavLink } from "react-router-dom";
import "../../styles/sidebar.scss";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBars,
  faHome, // ADDED: Dashboard icon
  faShoppingCart,
  faHistory,
  faTimes,
  faCog,
  // REMOVED: faUser (Profile icon)
} from "@fortawesome/free-solid-svg-icons";
import { useSidebar } from "../../context/SidebarContext.jsx";

export default function CustomerSidebar() {
  const {
    isCollapsed,
    toggleSidebar,
    isMobile,
    isMobileSidebarOpen,
    closeMobileSidebar,
  } = useSidebar();

  // Close sidebar when clicking on a link (mobile)
  const handleNavClick = () => {
    if (isMobile) {
      closeMobileSidebar();
    }
  };

  return (
    <>
      {/* Mobile Overlay */}
      {isMobileSidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={closeMobileSidebar}
          onKeyDown={(e) => e.key === "Escape" && closeMobileSidebar()}
          tabIndex={-1}
          role="button"
          aria-label="Close sidebar"
        />
      )}

      {/* Customer Sidebar */}
      <div
        className={`sidebar ${isCollapsed ? "collapsed" : ""} ${
          isMobileSidebarOpen ? "mobile-open" : ""
        }`}
        role="navigation"
        aria-label="Customer navigation"
      >
        <div className="sidebar-header">
          <button
            className="toggle-btn"
            onClick={toggleSidebar}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <FontAwesomeIcon icon={faBars} />
          </button>

          {/* Mobile Close Button */}
          {isMobile && (
            <button
              className="mobile-close-btn"
              onClick={closeMobileSidebar}
              aria-label="Close sidebar"
            >
              <FontAwesomeIcon icon={faTimes} />
            </button>
          )}
        </div>

        <nav aria-label="Customer menu">
          <ul className="menu">
            {/* Dashboard - Home/Overview for customers */}
            <li>
              <NavLink
                to="/customer-dashboard"
                className={({ isActive }) =>
                  isActive ? "nav-link active" : "nav-link"
                }
                onClick={(e) => {
                  console.log("🏠 Clicked: Dashboard -> /customer-dashboard");
                  handleNavClick();
                }}
              >
                <FontAwesomeIcon icon={faHome} aria-hidden="true" />
                <span className="menu-text">Dashboard</span>
              </NavLink>
            </li>

            {/* Place Order - Goes to customer orders page */}
            <li>
              <NavLink
                to="/customer-orders"
                className={({ isActive }) =>
                  isActive ? "nav-link active" : "nav-link"
                }
                onClick={(e) => {
                  console.log("🟢 Clicked: Place Order -> /customer-orders");
                  handleNavClick();
                }}
              >
                <FontAwesomeIcon icon={faShoppingCart} aria-hidden="true" />
                <span className="menu-text">Place Order</span>
              </NavLink>
            </li>

            {/* My Orders - Goes to customer transaction history */}
            <li>
              <NavLink
                to="/customer-transactions"
                className={({ isActive }) =>
                  isActive ? "nav-link active" : "nav-link"
                }
                onClick={(e) => {
                  console.log(
                    "🟣 Clicked: My Orders -> /customer-transactions"
                  );
                  handleNavClick();
                }}
              >
                <FontAwesomeIcon icon={faHistory} aria-hidden="true" />
                <span className="menu-text">My Orders</span>
              </NavLink>
            </li>

            {/* REMOVED: Profile section */}

            {/* Settings - Goes to customer settings page */}
            <li>
              <NavLink
                to="/customer-settings"
                className={({ isActive }) =>
                  isActive ? "nav-link active" : "nav-link"
                }
                onClick={(e) => {
                  console.log("🔧 Clicked: Settings -> /customer-settings");
                  handleNavClick();
                }}
              >
                <FontAwesomeIcon icon={faCog} aria-hidden="true" />
                <span className="menu-text">Settings</span>
              </NavLink>
            </li>
          </ul>
        </nav>
      </div>
    </>
  );
}
