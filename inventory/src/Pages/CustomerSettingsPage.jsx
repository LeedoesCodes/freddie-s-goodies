// src/Pages/CustomerSettingsPage.jsx
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { useSidebar } from "../context/SidebarContext";
import { useTheme } from "../context/ThemeContext";
import CustomerSidebar from "../components/UI/CustomerSidebar";
import Header from "../components/UI/Headers";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faUser,
  faMoon,
  faSun,
  faExclamationTriangle,
  faSignInAlt,
} from "@fortawesome/free-solid-svg-icons";
import { useNavigate } from "react-router-dom";

import "../styles/customer-settings.scss";

const CustomerSettingsPage = () => {
  const { currentUser, role } = useContext(AuthContext);
  const { isCollapsed } = useSidebar();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  // Not authenticated state
  if (!currentUser || role !== "customer") {
    return (
      <div className="page-container">
        <CustomerSidebar />
        <div
          className={`customer-settings-page ${isCollapsed ? "collapsed" : ""}`}
        >
          <Header />
          <div className="auth-required">
            <div className="auth-message">
              <FontAwesomeIcon icon={faExclamationTriangle} size="3x" />
              <h2>Access Denied</h2>
              <p>Please log in as a customer to access settings</p>
              <button
                className="login-btn"
                onClick={() => navigate("/customer-login")}
              >
                <FontAwesomeIcon icon={faSignInAlt} />
                Go to Customer Login
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <CustomerSidebar />
      <div
        className={`customer-settings-page ${isCollapsed ? "collapsed" : ""}`}
      >
        <Header />

        <div className="customer-settings-content">
          <div className="page-header">
            <h1>
              <FontAwesomeIcon icon={faUser} /> My Settings
            </h1>
            <p>Customize your application appearance</p>
          </div>

          {/* Theme Toggle (Functional) */}
          <div className="settings-section theme-section">
            <h2>
              <FontAwesomeIcon icon={theme === "dark" ? faMoon : faSun} />
              Appearance
            </h2>
            <div className="theme-toggle">
              <button
                className={`theme-btn ${theme === "light" ? "active" : ""}`}
                onClick={() => theme !== "light" && toggleTheme()}
              >
                <FontAwesomeIcon icon={faSun} />
                <span>Light</span>
              </button>
              <button
                className={`theme-btn ${theme === "dark" ? "active" : ""}`}
                onClick={() => theme !== "dark" && toggleTheme()}
              >
                <FontAwesomeIcon icon={faMoon} />
                <span>Dark</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerSettingsPage;
