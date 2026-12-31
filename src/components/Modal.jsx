// A simple accessible dialog.
// - Closes with Escape or by clicking the dark backdrop
// - Moves keyboard focus into the dialog when it opens, and back when it closes
import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

// Stack of open dialogs, so Escape only closes the top-most one
// (e.g. the edit form opened on top of the day view).
const openStack = []

export default function Modal({ title, onClose, children, footer, size = 'md' }) {
  const panelRef = useRef(null)
  // Keep the latest onClose in a ref, so the effect below runs only once
  // (parents usually pass a new arrow function on every render).
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const token = {}
    openStack.push(token)
    const previouslyFocused = document.activeElement
    // Focus the first input/button inside the dialog
    const first = panelRef.current?.querySelector('input, select, textarea, button:not([data-close])')
    first?.focus()

    const onKey = (e) => {
      if (e.key === 'Escape' && openStack.at(-1) === token) onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      openStack.splice(openStack.indexOf(token), 1)
      previouslyFocused?.focus?.()
    }
  }, [])

  const width = size === 'lg' ? 'max-w-2xl' : size === 'sm' ? 'max-w-sm' : 'max-w-lg'

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`animate-pop-in flex max-h-[92vh] w-full ${width} flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl dark:bg-slate-900`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
          <button data-close className="icon-btn" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-5 py-3 dark:border-slate-800">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
