// components/login-signup/Register.jsx
import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";
import "../../styles/register.scss";
import freddieLogo from "../../assets/images/freddie-logo.png";

import { auth } from "../../Firebase/firebase";
import { createUserWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../../Firebase/firebase";

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [passwordReveal, setPasswordReveal] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Back button handler
  const handleBackToRoleSelection = () => {
    navigate("/");
  };

  async function handleRegister(e) {
    e.preventDefault();
    setPrompt("");
    setLoading(true);

    if (!email || !password || !confirmPassword || !displayName.trim()) {
      setPrompt("Please fill in all fields.");
      setLoading(false);
      return;
    }

    if (displayName.trim().length < 2) {
      setPrompt("Display name must be at least 2 characters long.");
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setPrompt("Password must be at least 6 characters long.");
      setLoading(false);
      return;
    }

    if (password !== confirmPassword) {
      setPrompt("Passwords do not match.");
      setLoading(false);
      return;
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setPrompt("Please enter a valid email address.");
      setLoading(false);
      return;
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );
      const user = userCredential.user;

      console.log("User registered:", user);

      await setDoc(doc(db, "users", user.uid), {
        email: user.email,
        displayName: displayName.trim(),
        role: "pending",
        permissions: [],
        createdAt: new Date(),
      });

      await signOut(auth);

      navigate("/login", {
        state: {
          successMessage:
            "Account created! Please login and wait for admin approval.",
        },
      });
    } catch (err) {
      console.error("Error:", err.message);

      let errorMessage = "Registration failed. Please try again.";

      if (err.code === "auth/email-already-in-use") {
        errorMessage = "This email is already in use.";
      } else if (err.code === "auth/invalid-email") {
        errorMessage = "Invalid email format.";
      } else if (err.code === "auth/weak-password") {
        errorMessage = "Password is too weak (min 6 characters).";
      } else if (err.code === "auth/network-request-failed") {
        errorMessage = "Network error. Please check your connection.";
      }

      setPrompt(errorMessage);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="register-page">
      <div className="split-container">
        <div className="logo-side">
          {/* Back Button */}
          <button
            className="back-button"
            onClick={handleBackToRoleSelection}
            aria-label="Go back to role selection"
          >
            <FontAwesomeIcon icon={faArrowLeft} />
            <span>Back</span>
          </button>
          <img src={freddieLogo} alt="Company Logo" className="company-logo" />
        </div>

        <div className="form-side">
          <form onSubmit={handleRegister}>
            <h1>Employee Registration</h1>

            {/* Employee badge */}
            <div className="employee-badge"></div>

            <input
              type="text"
              placeholder="Full Name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={50}
              required
              disabled={loading}
            />

            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
            />
            <input
              type={passwordReveal ? "text" : "password"}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading}
            />
            <input
              type={passwordReveal ? "text" : "password"}
              placeholder="Confirm Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              disabled={loading}
            />
            <div className="show-password">
              <input
                type="checkbox"
                checked={passwordReveal}
                onChange={() => setPasswordReveal(!passwordReveal)}
                disabled={loading}
              />
              <label>Show Password</label>
            </div>

            <button
              type="submit"
              className="create-account-btn"
              disabled={loading}
            >
              {loading ? "Creating Account..." : "Create Account"}
            </button>

            <div className="employee-links">
              <p className="login-redirect">
                Already have an account? <Link to="/login">Login here</Link>
              </p>
            </div>

            {prompt && (
              <p
                className={`prompt ${
                  prompt.includes("created") ? "success" : "error"
                }`}
              >
                {prompt}
              </p>
            )}

            <div className="employee-footer"></div>
          </form>
        </div>
      </div>
    </div>
  );
}
