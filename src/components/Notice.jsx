// Message box: type = 'success' | 'warning' | 'error'
// Optional `action` (e.g. a button) is shown on the right.
export default function Notice({ type = 'success', children, action }) {
  if (!children) return null
  return (
    <div className={`notice notice-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <div className="notice-text">{children}</div>
      {action && <div className="notice-action">{action}</div>}
    </div>
  )
}
