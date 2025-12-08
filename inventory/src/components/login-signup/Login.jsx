// components/login-signup/Login.jsx
import React, { useState } from "react";
import { auth, db } from "../../Firebase/firebase";
import {
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  FacebookAuthProvider,
  signInWithPopup,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { useNavigate, Link, useLocation } from "react-router-dom";
import googleLogo from "../../assets/images/google-logo.png";
import facebookLogo from "../../assets/images/Facebook-logo.png";
import "../../styles/login.scss";
import freddieLogo from "../../assets/images/freddie-logo.png";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordReveal, setPasswordReveal] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const successMessage = location.state?.successMessage;

  // Back button handler
  const handleBackToRoleSelection = () => {
    navigate("/");
  };

  const handleUserRedirect = async (user) => {
    const userRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      const data = userSnap.data();
      if (data.role === "admin") navigate("/user-approvals");
      else if (data.role === "approved") navigate("/dashboard");
      else navigate("/lobby");
    } else {
      await setDoc(userRef, {
        email: user.email,
        role: "pending",
        permissions: [],
        createdAt: new Date(),
      });
      navigate("/lobby");
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );
      await handleUserRedirect(userCredential.user);
    } catch (err) {
      if (err.code === "auth/user-not-found") {
        setError("No account found with this email.");
      } else if (err.code === "auth/wrong-password") {
        setError("Incorrect password. Please try again.");
      } else if (err.code === "auth/invalid-credential") {
        setError(
          "Invalid login credentials. Please check your email and password."
        );
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setLoading(true);
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      await handleUserRedirect(result.user);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleFacebookLogin = async () => {
    try {
      setLoading(true);
      const provider = new FacebookAuthProvider();
      const result = await signInWithPopup(auth, provider);
      await handleUserRedirect(result.user);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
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
          <form onSubmit={handleLogin}>
            <h1>Login</h1>

            {successMessage && (
              <p className="prompt success">{successMessage}</p>
            )}

            <div className="inputbox">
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
            </div>

            <label className="show-password">
              <input
                type="checkbox"
                checked={passwordReveal}
                onChange={() => setPasswordReveal(!passwordReveal)}
                disabled={loading}
              />
              Show Password
            </label>

            <button type="submit" className="email-login" disabled={loading}>
              {loading ? "Logging in..." : "Login"}
            </button>

            <p className="or-text">or</p>

            <div className="social-login-container">
              <button
                type="button"
                className="google-login"
                onClick={handleGoogleLogin}
                disabled={loading}
              >
                <img src={googleLogo} alt="Google Logo" />
                Google
              </button>

              <button
                type="button"
                className="facebook-login"
                onClick={handleFacebookLogin}
                disabled={loading}
              >
                <img src={facebookLogo} alt="Facebook Logo" />
                Facebook
              </button>
            </div>

            {error && <p className="prompt error">{error}</p>}

            <div className="redirect">
              Don't have an account? <Link to="/register">Register here</Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
