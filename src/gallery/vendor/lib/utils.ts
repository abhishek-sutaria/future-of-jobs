/** Class join used by the 21st.dev sources copied into this gallery. */
export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ')
}
