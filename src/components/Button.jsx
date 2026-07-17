export default function Button({ children, onClick, variant = "primary", type = "button", disabled = false, className = "" }) {
  const base = "px-4 py-2 rounded-lg font-medium transition disabled:opacity-50 disabled:cursor-not-allowed";
  const variants = {
    primary: "bg-brand hover:bg-brand-dark text-white",
    secondary: "border border-gray-200 text-ink-soft hover:bg-gray-50",
    danger: "bg-red-500 hover:bg-red-600 text-white",
  };
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${base} ${variants[variant]} ${className}`}>
      {children}
    </button>
  );
}