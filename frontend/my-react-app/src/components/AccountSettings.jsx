import { useState } from 'react'
import axiosInstance from '../axiosInstance'
import './auth.css'

const AccountSettings = () => {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">Account security</div>
        <h1>Change password</h1>
        <p className="auth-subtitle">Use a unique password that you do not use on other websites.</p>
        <form onSubmit={async (event) => {
          event.preventDefault()
          setMessage('')
          setError('')
          if (newPassword !== confirmPassword) {
            setError('New passwords do not match.')
            return
          }
          setLoading(true)
          try {
            const response = await axiosInstance.post('/password/change/', {
              current_password: currentPassword,
              new_password: newPassword,
            })
            setMessage(response.data.detail)
            setCurrentPassword('')
            setNewPassword('')
            setConfirmPassword('')
          } catch (requestError) {
            const data = requestError.response?.data
            setError(data?.detail || data?.current_password?.[0] || data?.new_password?.join(' ') || 'Unable to change password.')
          } finally {
            setLoading(false)
          }
        }}>
          <div className="auth-field">
            <label htmlFor="current-password">Current password</label>
            <input id="current-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
          </div>
          <div className="auth-field">
            <label htmlFor="new-password">New password</label>
            <input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
          </div>
          <div className="auth-field">
            <label htmlFor="confirm-new-password">Confirm new password</label>
            <input id="confirm-new-password" type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
          </div>
          {error && <div className="auth-message error">{error}</div>}
          {message && <div className="auth-message success">{message}</div>}
          <button className="auth-submit" type="submit" disabled={loading}>{loading ? 'Updating...' : 'Update password'}</button>
        </form>
      </div>
    </div>
  )
}

export default AccountSettings
