// Message box: type = 'success' | 'warning' | 'error'
export default function Notice({ type = 'success', children }) {
  if (!children) return null
  return (
    <div className={`notice notice-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  )
}
