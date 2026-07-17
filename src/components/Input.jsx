export default function Input({ label, type = "text", value, onChange, placeholder = "", ...rest }) {
  return (
    <div className="mb-4">
      {label && <label className="block text-sm font-medium text-ink-soft mb-1">{label}</label>}
      <input
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand focus:ring-1 focus:ring-brand outline-none text-ink"
        {...rest}
      />
    </div>
  );
}