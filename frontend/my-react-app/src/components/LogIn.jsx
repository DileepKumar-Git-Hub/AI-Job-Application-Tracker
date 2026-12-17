import { useState, useContext } from "react"
import { Link, useNavigate } from 'react-router-dom'
import { AuthContext } from '../AuthProvider'
import axiosInstance from '../axiosInstance'
import './auth.css'

const LogIn = () => {
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const[error, setError] = useState('')
    const[successMessage, setSuccessMessage] = useState('')
    const[loading, setLoading] = useState(false)
    const {setIsLoggedIn} = useContext(AuthContext)
    const navigate = useNavigate()

    const handleLogin = async (e) => {
        e.preventDefault()
        setLoading(true)
        const Userdata ={
            username: username,
            password: password
        }
        try{
            const response = await axiosInstance.post('/token/', Userdata)
            localStorage.setItem('access_token', response.data.access)
            localStorage.setItem('refresh_token', response.data.refresh)
            setSuccessMessage('Login successful!')
            setError('')
            setIsLoggedIn(true)
            navigate('/dashboard')
        } catch (err) {
                const data = err.response?.data
                setError(data?.detail || data?.non_field_errors?.[0] || 'Invalid credentials. Please try again')
            
            
        } finally {
            setLoading(false)
        }
    }

  return (
    <div className="auth-page">
    <div className="auth-card">
        <div className="auth-brand">AI Job Tracker</div>
        <h1>Welcome back</h1>
        <p className="auth-subtitle">Sign in to manage applications, resumes, and your AI job search.</p>
        <form onSubmit={handleLogin}>
            <div className="auth-field"><label htmlFor="login-name">Username or email</label><input id="login-name" type="text" placeholder="you@example.com" autoComplete="username" maxLength={254} required value={username} onChange={(e) => setUsername(e.target.value)} />
            </div>
            <div className="auth-field"><label htmlFor="login-password">Password</label><input id="login-password" type="password" placeholder="Enter your password" autoComplete="current-password" maxLength={128} required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {error && <div className="auth-message error">{error}</div>}
            {successMessage && <div className="auth-message success">{successMessage}</div>}
            <button className="auth-submit" type="submit" disabled={loading}>{loading ? 'Signing in...' : 'Sign in'}</button>
                
        </form>
        <div className="auth-footer">New here? <Link to="/signup">Create an account</Link></div>
    </div>
    </div>
  )
}

export default LogIn
