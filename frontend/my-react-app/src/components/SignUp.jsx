import { useState } from 'react'
import { Link } from 'react-router-dom'
import axiosInstance from '../axiosInstance'
import './auth.css'

const SignUp = () => {
    const [username, setUsername] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState({})
    const [successMessage, setSuccessMessage] = useState('')
    const [loading, setLoading] = useState(false)
    const [confirmPassword, setConfirmPassword] = useState('')

    const handleRegistration = async (e) => {
        e.preventDefault()
        setLoading(true)
        setError({})
        if (password !== confirmPassword) {
            setError({ password: ['Passwords do not match.'] })
            setLoading(false)
            return
        }
        const userData = {
            username,
            email,
            password,
        }
        try {
            await axiosInstance.post('/register/', userData)
            setSuccessMessage('Account created successfully. You can sign in now.')
            setUsername('')
            setEmail('')
            setPassword('')
            setConfirmPassword('')
        } catch (err) {
            setError(err.response?.data || { detail: 'Registration failed' })
        } finally {
            setLoading(false)
        }
    }
    const score = [
        password.length >= 12,
        /[A-Z]/.test(password),
        /[0-9]/.test(password),
        /[^A-Za-z0-9]/.test(password),
    ].filter(Boolean).length

  return (
    <div className="auth-page">
    <div className="auth-card">
        <div className="auth-brand">AI Job Tracker</div>
        <h1>Create account</h1>
        <p className="auth-subtitle">Start organizing applications and getting AI-powered career help.</p>
        <form onSubmit={handleRegistration}>
            <div className="auth-field"><label htmlFor="signup-name">Username</label><input id="signup-name" type="text" placeholder="Choose a username" autoComplete="username" maxLength={150} required value={username} onChange={(e) => setUsername(e.target.value)} />
            {error.username && <small className="password-tips">{error.username}</small>}</div>
            <div className="auth-field"><label htmlFor="signup-email">Email address</label><input id="signup-email" type="email" placeholder="you@example.com" autoComplete="email" maxLength={254} required value={email} onChange={(e) => setEmail(e.target.value)} />
            {error.email && <small className="password-tips">{error.email}</small>}</div>
            <div className="auth-field"><label htmlFor="signup-password">Password</label><input id="signup-password" type="password" placeholder="Create a strong password" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={(e) => setPassword(e.target.value)} />
            <div className="password-meter">{[0,1,2,3].map((item) => <span key={item} className={item < score ? 'active' : ''} />)}</div>
            <small className="password-tips">Use 12+ characters with uppercase, a number, and a symbol.</small>
            {error.password && <small className="password-tips">{Array.isArray(error.password) ? error.password.join(' ') : error.password}</small>}</div>
            <div className="auth-field"><label htmlFor="signup-confirm">Confirm password</label><input id="signup-confirm" type="password" placeholder="Repeat your password" autoComplete="new-password" maxLength={128} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} /></div>
            {error.detail && <div className="auth-message error">{error.detail}</div>}
            {successMessage && <div className="auth-message success">{successMessage}</div>}
            <button className="auth-submit" type="submit" disabled={loading}>{loading ? 'Creating account...' : 'Create account'}</button>
                
        </form>
        <div className="auth-footer">Already have an account? <Link to="/login">Sign in</Link></div>
    </div>
    </div>
  )
}

export default SignUp

